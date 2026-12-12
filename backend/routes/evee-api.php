<?php

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use PhpOffice\PhpSpreadsheet\IOFactory;
use PhpOffice\PhpSpreadsheet\Spreadsheet;

Route::prefix('v1')->group(function () {
    Route::get('/health', fn () => response()->json([
        'status' => 'ok',
        'application' => 'EVEE Service Center',
    ]));
    Route::get('/categories', fn () => response()->json([
        'data' => DB::table('product_categories')->where('active', true)->orderBy('name')->get(),
    ]));
    Route::get('/cms/home', fn () => response()->json([
        'data' => DB::table('cms_sections')->where('active', true)->get()->map(function ($section) {
            $section->payload = $section->payload ? json_decode($section->payload, true) : null;

            return $section;
        }),
    ]));
    Route::get('/cms/media', function (Request $request) {
        $filters = $request->validate([
            'placement' => ['nullable', Rule::in(['hero', 'card', 'banner', 'gallery'])],
        ]);
        $media = DB::table('site_media')
            ->where('is_active', true)
            ->when($filters['placement'] ?? null, fn ($query, $placement) => $query->where('placement', $placement))
            ->orderBy('placement')
            ->orderBy('slot')
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get()
            ->map(fn ($item) => [
                'id' => $item->id,
                'placement' => $item->placement,
                'slot' => $item->slot,
                'media_type' => $item->media_type,
                'media_url' => Storage::disk(config('filesystems.site_media', 'public'))->url($item->file_path),
                'title' => $item->title,
                'subtitle' => $item->subtitle,
                'description' => $item->description,
                'alt_text' => $item->alt_text,
                'cta_label' => $item->cta_label,
                'cta_url' => $item->cta_url,
                'sort_order' => $item->sort_order,
            ]);

        return response()->json(['data' => $media]);
    });
    Route::get('/products/{id}', function (int $id) {
        $product = DB::table('products')->where('id', $id)->where('active', true)->first();
        abort_unless($product, 404);
        $product->category = $product->product_category_id
            ? DB::table('product_categories')->where('id', $product->product_category_id)->first()
            : null;
        $product->reviews = DB::table('product_reviews')
            ->where('product_id', $id)->where('status', 'approved')->orderByDesc('id')->limit(20)->get();
        $product->related = DB::table('products')
            ->where('active', true)->where('id', '!=', $id)
            ->when($product->product_category_id, fn ($query) => $query->where('product_category_id', $product->product_category_id))
            ->limit(6)->get();

        return response()->json(['data' => $product]);
    });
    Route::get('/search', function (Request $request) {
        $query = trim((string) $request->query('q', ''));
        $products = DB::table('products')
            ->where('active', true)
            ->when($query !== '', fn ($builder) => $builder->where(function ($sub) use ($query) {
                $sub->where('name', 'like', "%{$query}%")
                    ->orWhere('description', 'like', "%{$query}%")
                    ->orWhere('sku', 'like', "%{$query}%");
            }))
            ->when($request->query('category_id'), fn ($builder, $category) => $builder->where('product_category_id', $category))
            ->when($request->query('min_price'), fn ($builder, $price) => $builder->where('price', '>=', $price))
            ->when($request->query('max_price'), fn ($builder, $price) => $builder->where('price', '<=', $price))
            ->when($request->query('in_stock') === '1', fn ($builder) => $builder->where('stock', '>', 0))
            ->when($request->query('sort') === 'price_asc', fn ($builder) => $builder->orderBy('price'))
            ->when($request->query('sort') === 'price_desc', fn ($builder) => $builder->orderByDesc('price'))
            ->when($request->query('sort') === 'newest', fn ($builder) => $builder->orderByDesc('id'))
            ->when(! $request->query('sort'), fn ($builder) => $builder->orderByDesc('id'))
            ->paginate((int) $request->query('per_page', 12));

        return response()->json(['data' => $products]);
    });
    Route::middleware('auth:sanctum')->get('/admin/dashboard', function (Request $request) {
        $role = DB::table('roles')->where('id', $request->user()->role_id)->value('name');
        abort_unless(User::hasAdminRole($role), 403);
        $customerRoles = DB::table('roles')->where('name', 'customer')->pluck('id');

        return response()->json(['data' => [
            'customers' => DB::table('users')->whereIn('role_id', $customerRoles)->count(),
            'bookings' => DB::table('appointments')->count(),
            'pending_bookings' => DB::table('appointments')->where('status', 'pending')->count(),
            'confirmed_bookings' => DB::table('appointments')->where('status', 'confirmed')->count(),
            'completed_jobs' => DB::table('appointments')->where('status', 'completed')->count(),
            'technicians' => DB::table('technicians')->where('active', true)->count(),
            'products' => DB::table('products')->count(),
            'low_stock_products' => DB::table('products')->whereColumn('stock', '<=', 'minimum_stock')->count(),
            'orders' => DB::table('orders')->count(),
            'revenue' => DB::table('payments')->where('status', 'verified')->sum('amount'),
            'total_sales' => (float) DB::table('orders')->sum('total'),
            'todays_sales' => (float) DB::table('orders')->whereDate('created_at', today())->sum('total'),
            'monthly_sales' => (float) DB::table('orders')->whereYear('created_at', now()->year)->whereMonth('created_at', now()->month)->sum('total'),
            'total_orders' => DB::table('orders')->count(),
            'total_purchases' => (float) DB::table('purchases')->sum('total'),
            'total_expenses' => (float) DB::table('expenses')->sum('amount'),
            'outstanding_payments' => (float) DB::table('orders')->sum(DB::raw('total - paid_amount')),
            'inventory_value' => (float) DB::table('products')->sum(DB::raw('stock * price')),
            'service_bookings' => DB::table('appointments')->count(),
            'completed_services' => DB::table('appointments')->where('status', 'completed')->count(),
        ]]);
    });

    Route::post('/auth/register', function (Request $request) {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'phone' => ['nullable', 'string', 'max:30', 'unique:users,phone'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);
        $roleId = DB::table('roles')->where('name', 'customer')->value('id');
        $user = User::create([
            'name' => $data['name'],
            'email' => $data['email'],
            'phone' => $data['phone'] ?? null,
            'role_id' => $roleId,
            'password' => Hash::make($data['password']),
        ]);
        DB::table('customers')->insert([
            'user_id' => $user->id,
            'full_name' => $data['name'],
            'phone' => $data['phone'] ?? '',
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        DB::table('notifications')->insert([
            'user_id' => $user->id,
            'type' => 'registration_completed',
            'message' => 'Welcome to EVEE. Your customer account is ready.',
            'read' => false,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return response()->json([
            'data' => [
                'user' => $user,
                'token' => $user->createToken('customer')->plainTextToken,
            ],
        ], 201);
    })->middleware('throttle:5,1');

    Route::post('/auth/login', function (Request $request) {
        $data = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);
        $user = User::where('email', $data['email'])->first();
        if (! $user || ! Hash::check($data['password'], $user->password)) {
            throw ValidationException::withMessages(['email' => 'The supplied credentials are incorrect.']);
        }
        if (Schema::hasColumn('users', 'active') && ! (bool) ($user->active ?? true)) {
            throw ValidationException::withMessages(['email' => 'The supplied credentials are incorrect.']);
        }
        DB::table('activity_logs')->insert([
            'user_id' => $user->id,
            'action' => 'signed_in',
            'subject_type' => 'session',
            'subject_id' => null,
            'changes' => json_encode(['ip' => $request->ip(), 'user_agent' => substr((string) $request->userAgent(), 0, 500)]),
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return response()->json(['data' => [
            'user' => $user,
            'token' => $user->createToken('login')->plainTextToken,
        ]]);
    })->middleware('throttle:5,1');

    Route::post('/auth/forgot-password', function (Request $request) {
        $data = $request->validate([
            'email' => ['required', 'email', 'max:255'],
        ]);

        $defaultMailer = config('mail.default');
        $mailerConfig = config("mail.mailers.{$defaultMailer}", []);
        $transports = [$mailerConfig['transport'] ?? $defaultMailer];
        foreach ($mailerConfig['mailers'] ?? [] as $fallbackMailer) {
            $transports[] = config("mail.mailers.{$fallbackMailer}.transport", $fallbackMailer);
        }
        abort_if(
            array_intersect(['log', 'array'], $transports) !== [],
            503,
            'Password reset is temporarily unavailable.'
        );

        Password::sendResetLink($data);

        return response()->json([
            'message' => 'If an account exists for that email, reset instructions will be sent.',
        ]);
    })->middleware('throttle:5,1');

    Route::post('/auth/reset-password', function (Request $request) {
        $data = $request->validate([
            'token' => ['required', 'string'],
            'email' => ['required', 'email', 'max:255'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);

        $status = Password::reset($data, function (User $user, string $password) {
            $user->forceFill(['password' => Hash::make($password)])->save();
            $user->tokens()->delete();
        });

        if ($status !== Password::PASSWORD_RESET) {
            throw ValidationException::withMessages([
                'email' => 'This password reset link is invalid or expired.',
            ]);
        }

        return response()->json(['message' => 'Your password has been reset. Please sign in again.']);
    })->middleware('throttle:5,1');

    Route::get('/services', fn () => response()->json([
        'data' => DB::table('services')->where('active', true)->get(),
    ]));
    Route::get('/services/{id}', fn (int $id) => response()->json([
        'data' => DB::table('services')->where('id', $id)->where('active', true)->first(),
    ]));
    Route::get('/bookings/availability', function (Request $request) {
        $data = $request->validate([
            'date' => ['required', 'date', 'after_or_equal:today'],
        ]);
        $slots = ['09:00', '10:30', '12:00', '14:00', '16:00'];
        $booked = DB::table('appointments')
            ->where('preferred_date', $data['date'])
            ->whereNotIn('status', ['cancelled', 'completed'])
            ->pluck('preferred_time')
            ->map(fn ($time) => substr((string) $time, 0, 5))
            ->all();

        return response()->json(['data' => [
            'date' => $data['date'],
            'available_slots' => array_values(array_diff($slots, $booked)),
        ]]);
    });
    Route::get('/products', fn (Request $request) => response()->json([
        'data' => DB::table('products')
            ->where('active', true)
            ->when($request->query('search'), fn ($query, $search) => $query->where('name', 'like', "%{$search}%"))
            ->paginate((int) $request->query('per_page', 12)),
    ]));

    Route::post('/bookings', function (Request $request) {
        $data = $request->validate([
            'customer_name' => ['required', 'string', 'max:255'],
            'phone' => ['required', 'string', 'max:30'],
            'email' => ['nullable', 'email', 'max:255'],
            'address' => ['nullable', 'string', 'max:500'],
            'service_id' => ['required', 'integer', 'exists:services,id'],
            'scooter_model' => ['required', 'string', 'max:255'],
            'registration_number' => ['nullable', 'string', 'max:100'],
            'problem_description' => ['nullable', 'string', 'max:3000'],
            'preferred_date' => ['required', 'date', 'after_or_equal:today'],
            'preferred_time' => ['required', 'date_format:H:i'],
        ]);
        $conflict = DB::table('appointments')
            ->where('preferred_date', $data['preferred_date'])
            ->where('preferred_time', $data['preferred_time'])
            ->whereNotIn('status', ['cancelled', 'completed'])
            ->exists();
        if ($conflict) {
            throw ValidationException::withMessages(['preferred_time' => 'This appointment slot is already booked.']);
        }
        $reference = 'EV-'.strtoupper(bin2hex(random_bytes(4)));
        $customerId = $request->user()
            ? DB::table('customers')->where('user_id', $request->user()->id)->value('id')
            : null;
        $id = DB::table('appointments')->insertGetId([
            ...$data,
            'customer_id' => $customerId,
            'reference' => $reference,
            'status' => 'pending',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return response()->json(['data' => DB::table('appointments')->where('id', $id)->first()], 201);
    });

    Route::post('/service-tracking', function (Request $request) {
        $data = $request->validate([
            'booking_id' => ['required', 'string'],
            'phone' => ['required', 'string'],
        ]);
        $booking = DB::table('appointments')
            ->where('reference', $data['booking_id'])
            ->where('phone', $data['phone'])
            ->first();
        if (! $booking) {
            throw ValidationException::withMessages(['booking_id' => 'Booking was not found for the supplied phone number.']);
        }

        return response()->json(['data' => $booking]);
    });

    Route::post('/contact', function (Request $request) {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255'],
            'phone' => ['nullable', 'string', 'max:30'],
            'message' => ['required', 'string', 'max:5000'],
        ]);
        $id = DB::table('contact_messages')->insertGetId([
            ...$data,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return response()->json(['data' => ['id' => $id]], 201);
    });

    Route::get('/cart', function (Request $request) {
        $data = $request->validate(['session_id' => ['required', 'string', 'max:100']]);
        $cart = DB::table('carts')->where('session_id', $data['session_id'])->first();
        $items = $cart ? DB::table('cart_items')
            ->join('products', 'products.id', '=', 'cart_items.product_id')
            ->where('cart_items.cart_id', $cart->id)
            ->select(
                'cart_items.id',
                'cart_items.product_id',
                'cart_items.quantity',
                'cart_items.unit_price',
                'products.name',
                'products.sku',
                'products.stock',
                'products.active',
                'products.price as current_price'
            )->get() : collect();
        $subtotalCents = $items->sum(fn ($item) => (int) round(((float) $item->current_price) * 100) * (int) $item->quantity);

        return response()->json(['data' => [
            'session_id' => $data['session_id'],
            'items' => $items,
            'subtotal' => number_format($subtotalCents / 100, 2, '.', ''),
        ]]);
    });

    Route::post('/cart/items', function (Request $request) {
        $data = $request->validate([
            'session_id' => ['required', 'string', 'max:100'],
            'product_id' => ['required', 'integer', 'exists:products,id'],
            'quantity' => ['required', 'integer', 'min:1', 'max:100'],
        ]);
        $cart = DB::transaction(function () use ($data) {
            $cart = DB::table('carts')->where('session_id', $data['session_id'])->lockForUpdate()->first();
            $cartId = $cart ? $cart->id : DB::table('carts')->insertGetId([
                'session_id' => $data['session_id'],
                'created_at' => now(),
                'updated_at' => now(),
            ]);
            $product = DB::table('products')->where('id', $data['product_id'])->where('active', true)->lockForUpdate()->first();
            abort_unless($product, 422);
            $existing = DB::table('cart_items')->where('cart_id', $cartId)->where('product_id', $data['product_id'])->first();
            $nextQuantity = (int) ($existing->quantity ?? 0) + (int) $data['quantity'];
            if ($nextQuantity > (int) $product->stock) {
                throw ValidationException::withMessages(['quantity' => 'Requested quantity exceeds available stock.']);
            }
            if ($existing) {
                DB::table('cart_items')->where('id', $existing->id)->update([
                    'quantity' => $nextQuantity,
                    'unit_price' => $product->price,
                    'updated_at' => now(),
                ]);
            } else {
                DB::table('cart_items')->insert([
                    'cart_id' => $cartId,
                    'product_id' => $data['product_id'],
                    'quantity' => $nextQuantity,
                    'unit_price' => $product->price,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }

            return $cartId;
        });

        return response()->json(['data' => ['cart_id' => $cart, 'session_id' => $data['session_id']]], 201);
    });

    Route::put('/cart/items/{id}', function (Request $request, int $id) {
        $data = $request->validate([
            'session_id' => ['required', 'string', 'max:100'],
            'quantity' => ['required', 'integer', 'min:1', 'max:100'],
        ]);
        DB::transaction(function () use ($data, $id) {
            $cart = DB::table('carts')->where('session_id', $data['session_id'])->first();
            abort_unless($cart, 404);
            $item = DB::table('cart_items')->where('id', $id)->where('cart_id', $cart->id)->lockForUpdate()->first();
            abort_unless($item, 404);
            $product = DB::table('products')->where('id', $item->product_id)->where('active', true)->lockForUpdate()->first();
            abort_unless($product, 422);
            if ($data['quantity'] > (int) $product->stock) {
                throw ValidationException::withMessages(['quantity' => 'Requested quantity exceeds available stock.']);
            }
            DB::table('cart_items')->where('id', $id)->update([
                'quantity' => $data['quantity'],
                'unit_price' => $product->price,
                'updated_at' => now(),
            ]);
        });

        return response()->json(['message' => 'Cart updated']);
    });

    Route::delete('/cart/items/{id}', function (Request $request, int $id) {
        $data = $request->validate(['session_id' => ['required', 'string', 'max:100']]);
        $cart = DB::table('carts')->where('session_id', $data['session_id'])->first();
        abort_unless($cart, 404);
        DB::table('cart_items')->where('id', $id)->where('cart_id', $cart->id)->delete();

        return response()->json(['message' => 'Cart item removed']);
    });

    Route::post('/orders/track', function (Request $request) {
        $data = $request->validate([
            'reference' => ['required', 'string', 'max:100'],
            'phone' => ['required', 'string', 'max:30'],
        ]);
        $order = DB::table('orders')
            ->where('reference', $data['reference'])
            ->where('phone', $data['phone'])
            ->first();
        abort_unless($order, 404);
        $order->items = DB::table('order_items')->join('products', 'products.id', '=', 'order_items.product_id')->where('order_items.order_id', $order->id)->select('order_items.*', 'products.name as product_name')->get();
        $order->timeline = DB::table('order_status_histories')->where('order_id', $order->id)->orderBy('id')->get();
        unset($order->address, $order->invoice_snapshot, $order->created_by);

        return response()->json(['data' => $order]);
    });

    Route::post('/checkout', function (Request $request) {
        $data = $request->validate([
            'session_id' => ['required', 'string', 'max:100'],
            'customer_name' => ['required', 'string', 'max:255'],
            'email' => ['nullable', 'email', 'max:255'],
            'phone' => ['required', 'string', 'max:30'],
            'country' => ['required', 'string', 'max:100'],
            'city' => ['required', 'string', 'max:100'],
            'address' => ['required', 'string', 'max:1000'],
            'postal_code' => ['nullable', 'string', 'max:30'],
            'delivery_instructions' => ['nullable', 'string', 'max:1000'],
            'payment_method' => ['required', Rule::in(['Cash on Delivery', 'Bank Transfer', 'Manual Payment', 'Other'])],
            'payment_reference' => ['nullable', 'string', 'max:255'],
            'shipping' => ['nullable', 'numeric', 'min:0'],
        ]);
        $order = DB::transaction(function () use ($data) {
            $cart = DB::table('carts')->where('session_id', $data['session_id'])->lockForUpdate()->first();
            abort_unless($cart, 422);
            $cartItems = DB::table('cart_items')->where('cart_id', $cart->id)->get();
            abort_unless($cartItems->count() > 0, 422);

            $subtotalCents = 0;
            $rows = [];
            foreach ($cartItems as $item) {
                $product = DB::table('products')->where('id', $item->product_id)->where('active', true)->lockForUpdate()->first();
                abort_unless($product, 422);
                if ((int) $item->quantity > (int) $product->stock) {
                    throw ValidationException::withMessages(['cart' => "{$product->name} is no longer available in the requested quantity."]);
                }
                $unitCents = (int) round(((float) $product->price) * 100);
                $lineCents = $unitCents * (int) $item->quantity;
                $subtotalCents += $lineCents;
                $rows[] = ['product' => $product, 'quantity' => (int) $item->quantity, 'unitCents' => $unitCents, 'lineCents' => $lineCents];
            }
            $shippingCents = (int) round(((float) ($data['shipping'] ?? 0)) * 100);
            $grandCents = $subtotalCents + $shippingCents;
            $reference = 'EV-ORD-'.strtoupper(Str::random(8));
            $orderId = DB::table('orders')->insertGetId([
                'reference' => $reference,
                'customer_id' => $cart->customer_id,
                'subtotal' => number_format($subtotalCents / 100, 2, '.', ''),
                'discount' => 0,
                'tax' => 0,
                'shipping' => number_format($shippingCents / 100, 2, '.', ''),
                'total' => number_format($grandCents / 100, 2, '.', ''),
                'paid_amount' => 0,
                'status' => 'placed',
                'payment_status' => 'unpaid',
                'payment_method' => $data['payment_method'],
                'payment_reference' => $data['payment_reference'] ?? null,
                'customer_name' => $data['customer_name'],
                'phone' => $data['phone'],
                'address' => $data['address'],
                'country' => $data['country'],
                'city' => $data['city'],
                'postal_code' => $data['postal_code'] ?? null,
                'delivery_instructions' => $data['delivery_instructions'] ?? null,
                'currency' => 'PKR',
                'exchange_rate' => 1,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
            foreach ($rows as $row) {
                DB::table('order_items')->insert([
                    'order_id' => $orderId,
                    'product_id' => $row['product']->id,
                    'quantity' => $row['quantity'],
                    'unit_price' => number_format($row['unitCents'] / 100, 2, '.', ''),
                    'total' => number_format($row['lineCents'] / 100, 2, '.', ''),
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
                DB::table('products')->where('id', $row['product']->id)->update([
                    'stock' => DB::raw('stock - '.(int) $row['quantity']),
                    'updated_at' => now(),
                ]);
                DB::table('stock_movements')->insert([
                    'product_id' => $row['product']->id,
                    'user_id' => null,
                    'type' => 'checkout',
                    'quantity' => -((int) $row['quantity']),
                    'reason' => 'Store checkout '.$reference,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }
            $snapshot = [
                'invoice_number' => $reference,
                'invoice_date' => now()->toDateString(),
                'currency' => 'PKR',
                'customer' => [
                    'name' => $data['customer_name'],
                    'email' => $data['email'] ?? null,
                    'phone' => $data['phone'],
                    'address' => $data['address'],
                    'city' => $data['city'],
                    'country' => $data['country'],
                ],
                'items' => array_map(fn ($row) => [
                    'product_name' => $row['product']->name,
                    'sku' => $row['product']->sku ?? null,
                    'quantity' => $row['quantity'],
                    'unit_price' => number_format($row['unitCents'] / 100, 2, '.', ''),
                    'total' => number_format($row['lineCents'] / 100, 2, '.', ''),
                ], $rows),
                'subtotal' => number_format($subtotalCents / 100, 2, '.', ''),
                'shipping' => number_format($shippingCents / 100, 2, '.', ''),
                'grand_total' => number_format($grandCents / 100, 2, '.', ''),
                'paid_amount' => '0.00',
                'remaining_amount' => number_format($grandCents / 100, 2, '.', ''),
                'payment_status' => 'unpaid',
            ];
            DB::table('orders')->where('id', $orderId)->update(['invoice_snapshot' => json_encode($snapshot), 'updated_at' => now()]);
            DB::table('order_status_histories')->insert([
                'order_id' => $orderId,
                'status' => 'placed',
                'notes' => 'Order submitted from storefront',
                'created_at' => now(),
                'updated_at' => now(),
            ]);
            DB::table('invoices')->insert([
                'reference' => $reference,
                'order_id' => $orderId,
                'subtotal' => number_format($subtotalCents / 100, 2, '.', ''),
                'tax' => 0,
                'total' => number_format($grandCents / 100, 2, '.', ''),
                'status' => 'unpaid',
                'snapshot' => json_encode($snapshot),
                'paid_amount' => 0,
                'remaining_amount' => number_format($grandCents / 100, 2, '.', ''),
                'currency' => 'PKR',
                'exchange_rate' => 1,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
            DB::table('cart_items')->where('cart_id', $cart->id)->delete();

            return DB::table('orders')->where('id', $orderId)->first();
        });

        return response()->json(['data' => $order], 201);
    });

    Route::middleware('auth:sanctum')->group(function () {
        $admin = function (Request $request): void {
            abort_unless(User::hasAdminRole(DB::table('roles')->where('id', $request->user()->role_id)->value('name')), 403);
        };
        $superAdmin = function (Request $request): void {
            abort_unless(DB::table('roles')->where('id', $request->user()->role_id)->value('name') === 'super_admin', 403);
        };

        Route::get('/admin/categories', function (Request $request) use ($admin) {
            $admin($request);
            $query = DB::table('product_categories')->select('*');
            if ($search = trim((string) $request->query('search', ''))) {
                $query->where('name', 'like', "%{$search}%");
            }

            return response()->json(['data' => $query->orderBy('name')->paginate((int) $request->query('per_page', 20))]);
        });
        Route::post('/admin/categories', function (Request $request) use ($admin) {
            $admin($request);
            $data = $request->validate([
                'name' => ['required', 'string', 'max:255'],
                'slug' => ['nullable', 'string', 'max:255', 'unique:product_categories,slug'],
                'active' => ['boolean'],
            ]);
            $slug = $data['slug'] ?? Str::slug($data['name']);
            $id = DB::table('product_categories')->insertGetId([
                'name' => $data['name'], 'slug' => $slug,
                'active' => $data['active'] ?? true, 'created_at' => now(), 'updated_at' => now(),
            ]);

            return response()->json(['data' => DB::table('product_categories')->where('id', $id)->first()], 201);
        });
        Route::put('/admin/categories/{id}', function (Request $request, int $id) use ($admin) {
            $admin($request);
            $data = $request->validate([
                'name' => ['required', 'string', 'max:255'],
                'slug' => ['nullable', 'string', 'max:255', 'unique:product_categories,slug,'.$id],
                'active' => ['boolean'],
            ]);
            abort_unless(DB::table('product_categories')->where('id', $id)->exists(), 404);
            DB::table('product_categories')->where('id', $id)->update([
                'name' => $data['name'], 'slug' => $data['slug'] ?? Str::slug($data['name']),
                'active' => $data['active'] ?? true, 'updated_at' => now(),
            ]);

            return response()->json(['data' => DB::table('product_categories')->where('id', $id)->first()]);
        });
        Route::delete('/admin/categories/{id}', function (Request $request, int $id) use ($admin) {
            $admin($request);
            abort_unless(DB::table('product_categories')->where('id', $id)->exists(), 404);
            abort_if(DB::table('products')->where('product_category_id', $id)->exists(), 422, 'Category cannot be deleted because products depend on it.');
            DB::table('product_categories')->where('id', $id)->delete();

            return response()->json(['message' => 'Category deleted.']);
        });

        Route::get('/admin/products', function (Request $request) use ($admin) {
            $admin($request);
            $query = DB::table('products')->leftJoin('product_categories', 'product_categories.id', '=', 'products.product_category_id')
                ->select('products.*', 'product_categories.name as category_name');
            if ($search = trim((string) $request->query('search', ''))) {
                $query->where(fn ($q) => $q->where('products.name', 'like', "%{$search}%")->orWhere('products.sku', 'like', "%{$search}%"));
            }
            if ($request->query('category_id') !== null) {
                $query->where('products.product_category_id', $request->integer('category_id'));
            }
            if ($request->query('active') !== null) {
                $query->where('products.active', $request->boolean('active'));
            }

            return response()->json(['data' => $query->orderByDesc('products.id')->paginate((int) $request->query('per_page', 20))]);
        });
        Route::post('/admin/products', function (Request $request) use ($admin) {
            $admin($request);
            $data = $request->validate([
                'name' => ['required', 'string', 'max:255'],
                'slug' => ['nullable', 'string', 'max:255', 'unique:products,slug'],
                'description' => ['nullable', 'string'],
                'price' => ['required', 'numeric', 'min:0'],
                'stock' => ['nullable', 'integer', 'min:0'],
                'minimum_stock' => ['nullable', 'integer', 'min:0'],
                'sku' => ['nullable', 'string', 'max:255', 'unique:products,sku'],
                'product_category_id' => ['nullable', 'integer', 'exists:product_categories,id'],
                'active' => ['boolean'],
                'image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
            ]);
            $imagePath = null;
            if ($request->hasFile('image')) {
                $imagePath = $request->file('image')->store('products', 'public');
            }
            $id = DB::transaction(function () use ($data, $imagePath) {
                $id = DB::table('products')->insertGetId([
                    'name' => $data['name'], 'slug' => $data['slug'] ?? Str::slug($data['name']),
                    'description' => $data['description'] ?? null, 'price' => $data['price'],
                    'stock' => $data['stock'] ?? 0, 'minimum_stock' => $data['minimum_stock'] ?? 5,
                    'sku' => $data['sku'] ?? null, 'product_category_id' => $data['product_category_id'] ?? null,
                    'active' => $data['active'] ?? true, 'image' => $imagePath,
                    'created_at' => now(), 'updated_at' => now(),
                ]);
                DB::table('inventory')->updateOrInsert(['product_id' => $id], [
                    'available' => $data['stock'] ?? 0, 'reserved' => 0, 'sold' => 0,
                    'created_at' => now(), 'updated_at' => now(),
                ]);

                return $id;
            });

            return response()->json(['data' => DB::table('products')->where('id', $id)->first()], 201);
        });
        Route::put('/admin/products/{id}', function (Request $request, int $id) use ($admin) {
            $admin($request);
            $data = $request->validate([
                'name' => ['required', 'string', 'max:255'],
                'slug' => ['nullable', 'string', 'max:255', 'unique:products,slug,'.$id],
                'description' => ['nullable', 'string'],
                'price' => ['required', 'numeric', 'min:0'],
                'stock' => ['nullable', 'integer', 'min:0'],
                'minimum_stock' => ['nullable', 'integer', 'min:0'],
                'sku' => ['nullable', 'string', 'max:255', 'unique:products,sku,'.$id],
                'product_category_id' => ['nullable', 'integer', 'exists:product_categories,id'],
                'active' => ['boolean'],
                'image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
            ]);
            $product = DB::table('products')->where('id', $id)->first();
            abort_unless($product, 404);
            $oldImage = $product->image;
            $imagePath = $oldImage;
            if ($request->hasFile('image')) {
                $imagePath = $request->file('image')->store('products', 'public');
            }
            DB::transaction(function () use ($data, $id, $imagePath) {
                DB::table('products')->where('id', $id)->update([
                    'name' => $data['name'], 'slug' => $data['slug'] ?? Str::slug($data['name']),
                    'description' => $data['description'] ?? null, 'price' => $data['price'],
                    'stock' => $data['stock'] ?? 0, 'minimum_stock' => $data['minimum_stock'] ?? 5,
                    'sku' => $data['sku'] ?? null, 'product_category_id' => $data['product_category_id'] ?? null,
                    'active' => $data['active'] ?? true, 'image' => $imagePath, 'updated_at' => now(),
                ]);
                DB::table('inventory')->updateOrInsert(['product_id' => $id], [
                    'available' => $data['stock'] ?? 0, 'reserved' => 0, 'sold' => 0, 'updated_at' => now(),
                ]);
            });
            if ($request->hasFile('image') && $oldImage && $oldImage !== $imagePath) {
                Storage::disk('public')->delete($oldImage);
            }

            return response()->json(['data' => DB::table('products')->where('id', $id)->first()]);
        });
        Route::delete('/admin/products/{id}', function (Request $request, int $id) use ($admin) {
            $admin($request);
            $product = DB::table('products')->where('id', $id)->first();
            abort_unless($product, 404);
            abort_if(DB::table('order_items')->where('product_id', $id)->exists(), 422, 'Product cannot be deleted because sales depend on it.');
            DB::table('products')->where('id', $id)->delete();
            if ($product->image) {
                Storage::disk('public')->delete($product->image);
            }

            return response()->json(['message' => 'Product deleted.']);
        });

        Route::get('/admin/services', function (Request $request) use ($admin) {
            $admin($request);
            $query = DB::table('services')->leftJoin('service_categories', 'service_categories.id', '=', 'services.service_category_id')
                ->select('services.*', 'service_categories.name as category_name');
            if ($search = trim((string) $request->query('search', ''))) {
                $query->where('services.name', 'like', "%{$search}%");
            }

            return response()->json(['data' => $query->orderByDesc('services.id')->paginate((int) $request->query('per_page', 20))]);
        });
        Route::post('/admin/services', function (Request $request) use ($admin) {
            $admin($request);
            $data = $request->validate([
                'name' => ['required', 'string', 'max:255'], 'slug' => ['nullable', 'string', 'max:255', 'unique:services,slug'],
                'description' => ['nullable', 'string'], 'price' => ['nullable', 'numeric', 'min:0'],
                'duration_minutes' => ['nullable', 'integer', 'min:1'], 'service_category_id' => ['required', 'integer', 'exists:service_categories,id'],
                'active' => ['boolean'], 'image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
            ]);
            $imagePath = $request->hasFile('image') ? $request->file('image')->store('services', 'public') : null;
            $id = DB::table('services')->insertGetId([
                'name' => $data['name'], 'slug' => $data['slug'] ?? Str::slug($data['name']),
                'description' => $data['description'] ?? null, 'price' => $data['price'] ?? null,
                'duration_minutes' => $data['duration_minutes'] ?? 60, 'service_category_id' => $data['service_category_id'],
                'active' => $data['active'] ?? true, 'image' => $imagePath, 'created_at' => now(), 'updated_at' => now(),
            ]);

            return response()->json(['data' => DB::table('services')->where('id', $id)->first()], 201);
        });
        Route::put('/admin/services/{id}', function (Request $request, int $id) use ($admin) {
            $admin($request);
            $data = $request->validate([
                'name' => ['required', 'string', 'max:255'], 'slug' => ['nullable', 'string', 'max:255', 'unique:services,slug,'.$id],
                'description' => ['nullable', 'string'], 'price' => ['nullable', 'numeric', 'min:0'],
                'duration_minutes' => ['nullable', 'integer', 'min:1'], 'service_category_id' => ['required', 'integer', 'exists:service_categories,id'],
                'active' => ['boolean'], 'image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
            ]);
            $service = DB::table('services')->where('id', $id)->first();
            abort_unless($service, 404);
            $imagePath = $service->image;
            if ($request->hasFile('image')) {
                $imagePath = $request->file('image')->store('services', 'public');
            }
            DB::table('services')->where('id', $id)->update([
                'name' => $data['name'], 'slug' => $data['slug'] ?? Str::slug($data['name']),
                'description' => $data['description'] ?? null, 'price' => $data['price'] ?? null,
                'duration_minutes' => $data['duration_minutes'] ?? 60, 'service_category_id' => $data['service_category_id'],
                'active' => $data['active'] ?? true, 'image' => $imagePath, 'updated_at' => now(),
            ]);
            if ($request->hasFile('image') && $service->image) {
                Storage::disk('public')->delete($service->image);
            }

            return response()->json(['data' => DB::table('services')->where('id', $id)->first()]);
        });
        Route::delete('/admin/services/{id}', function (Request $request, int $id) use ($admin) {
            $admin($request);
            $service = DB::table('services')->where('id', $id)->first();
            abort_unless($service, 404);
            abort_if(DB::table('appointments')->where('service_id', $id)->exists(), 422, 'Service cannot be deleted because bookings depend on it.');
            DB::table('services')->where('id', $id)->delete();
            if ($service->image) {
                Storage::disk('public')->delete($service->image);
            }

            return response()->json(['message' => 'Service deleted.']);
        });

        Route::post('/admin/inventory/{productId}/adjust', function (Request $request, int $productId) use ($admin) {
            $admin($request);
            $data = $request->validate([
                'quantity' => ['required', 'integer', 'not_in:0'],
                'reason' => ['required', 'string', 'max:255'],
                'notes' => ['nullable', 'string', 'max:2000'],
            ]);
            $product = DB::table('products')->where('id', $productId)->lockForUpdate()->first();
            abort_unless($product, 404);
            $newStock = (int) $product->stock + (int) $data['quantity'];
            abort_if($newStock < 0, 422, 'Stock adjustment would create negative inventory.');
            DB::transaction(function () use ($productId, $data, $newStock, $request) {
                DB::table('products')->where('id', $productId)->update(['stock' => $newStock, 'updated_at' => now()]);
                DB::table('inventory')->updateOrInsert(['product_id' => $productId], [
                    'available' => $newStock, 'reserved' => 0, 'sold' => 0, 'updated_at' => now(),
                ]);
                DB::table('stock_movements')->insert([
                    'product_id' => $productId, 'type' => $data['quantity'] > 0 ? 'adjustment_in' : 'adjustment_out',
                    'quantity' => abs((int) $data['quantity']), 'reason' => $data['reason'],
                    'user_id' => $request->user()->id, 'notes' => $data['notes'] ?? null,
                    'created_at' => now(), 'updated_at' => now(),
                ]);
            });

            return response()->json(['data' => DB::table('products')->where('id', $productId)->first()]);
        });

        Route::get('/admin/quotations', function (Request $request) use ($admin) {
            $admin($request);
            $query = DB::table('quotations');
            if ($search = trim((string) $request->query('search', ''))) {
                $query->where(fn ($q) => $q->where('reference', 'like', "%{$search}%")->orWhere('customer_name', 'like', "%{$search}%"));
            }
            if ($request->query('status')) {
                $query->where('status', $request->query('status'));
            }

            return response()->json(['data' => $query->orderByDesc('id')->paginate((int) $request->query('per_page', 20))]);
        });
        Route::post('/admin/quotations', function (Request $request) use ($admin) {
            $admin($request);
            $data = $request->validate([
                'appointment_id' => ['required', 'integer', 'exists:appointments,id'],
                'customer_name' => ['nullable', 'string', 'max:255'],
                'customer_email' => ['nullable', 'email', 'max:255'],
                'valid_until' => ['nullable', 'date'],
                'admin_notes' => ['nullable', 'string', 'max:5000'],
                'discount' => ['nullable', 'numeric', 'min:0'],
                'items' => ['required', 'array', 'min:1', 'max:100'],
                'items.*.description' => ['required', 'string', 'max:255'],
                'items.*.quantity' => ['required', 'integer', 'min:1'],
                'items.*.unit_price' => ['required', 'numeric', 'min:0'],
            ]);
            $subtotalCents = 0;
            foreach ($data['items'] as $item) {
                $subtotalCents += (int) round((float) $item['unit_price'] * 100) * (int) $item['quantity'];
            }
            $discountCents = (int) round((float) ($data['discount'] ?? 0) * 100);
            abort_if($discountCents > $subtotalCents, 422, 'Discount cannot exceed the quotation subtotal.');
            $taxSetting = (float) (DB::table('website_settings')->where('key', 'tax_rate')->value('value') ?? 0);
            abort_if($taxSetting < 0 || $taxSetting > 100, 422, 'The configured tax rate is invalid.');
            $taxableCents = max(0, $subtotalCents - $discountCents);
            $taxCents = (int) round($taxableCents * $taxSetting / 100);
            $totalCents = $taxableCents + $taxCents;
            $appointment = DB::table('appointments')->where('id', $data['appointment_id'])->first();
            $quotation = DB::transaction(function () use ($data, $subtotalCents, $taxCents, $totalCents, $appointment) {
                $id = DB::table('quotations')->insertGetId([
                    'reference' => 'QT-'.strtoupper(Str::random(10)),
                    'appointment_id' => $data['appointment_id'],
                    'customer_id' => $appointment->customer_id,
                    'customer_name' => $data['customer_name'] ?? $appointment->customer_name,
                    'customer_email' => $data['customer_email'] ?? $appointment->email,
                    'subtotal' => number_format($subtotalCents / 100, 2, '.', ''),
                    'tax' => number_format($taxCents / 100, 2, '.', ''),
                    'total' => number_format($totalCents / 100, 2, '.', ''),
                    'valid_until' => $data['valid_until'] ?? null,
                    'admin_notes' => $data['admin_notes'] ?? null,
                    'status' => 'draft',
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
                foreach ($data['items'] as $item) {
                    $unitCents = (int) round((float) $item['unit_price'] * 100);
                    DB::table('quotation_items')->insert([
                        'quotation_id' => $id,
                        'description' => $item['description'],
                        'quantity' => $item['quantity'],
                        'unit_price' => number_format($unitCents / 100, 2, '.', ''),
                        'total' => number_format(($unitCents * (int) $item['quantity']) / 100, 2, '.', ''),
                        'created_at' => now(),
                        'updated_at' => now(),
                    ]);
                }

                return DB::table('quotations')->where('id', $id)->first();
            });

            return response()->json(['data' => $quotation], 201);
        });
        Route::put('/admin/quotations/{id}/status', function (Request $request, int $id) use ($admin) {
            $admin($request);
            $data = $request->validate([
                'status' => ['required', Rule::in(['draft', 'sent', 'approved', 'rejected', 'expired'])],
                'admin_notes' => ['nullable', 'string', 'max:5000'],
                'valid_until' => ['nullable', 'date'],
            ]);
            abort_unless(DB::table('quotations')->where('id', $id)->exists(), 404);
            DB::table('quotations')->where('id', $id)->update([
                'status' => $data['status'], 'admin_notes' => $data['admin_notes'] ?? null,
                'valid_until' => $data['valid_until'] ?? null, 'updated_at' => now(),
            ]);

            return response()->json(['data' => DB::table('quotations')->where('id', $id)->first()]);
        });

        Route::get('/admin/users', function (Request $request) use ($superAdmin) {
            $superAdmin($request);
            $query = DB::table('users')->leftJoin('roles', 'roles.id', '=', 'users.role_id')
                ->select('users.id', 'users.name', 'users.email', 'users.phone', 'users.role_id', 'roles.name as role_name', 'users.created_at')
                ->selectRaw(Schema::hasColumn('users', 'active') ? 'users.active' : '1 as active')
                ->selectRaw('(SELECT COUNT(*) FROM personal_access_tokens WHERE personal_access_tokens.tokenable_id = users.id AND personal_access_tokens.tokenable_type = ?) AS active_sessions', [User::class]);
            if ($search = trim((string) $request->query('search', ''))) {
                $query->where(fn ($q) => $q->where('users.name', 'like', "%{$search}%")->orWhere('users.email', 'like', "%{$search}%"));
            }

            return response()->json(['data' => $query->orderByDesc('users.id')->paginate((int) $request->query('per_page', 20))]);
        });
        Route::post('/admin/users', function (Request $request) use ($superAdmin) {
            $superAdmin($request);
            $data = $request->validate([
                'name' => ['required', 'string', 'max:255'],
                'email' => ['required', 'email', 'max:255', 'unique:users,email'],
                'phone' => ['nullable', 'string', 'max:30', 'unique:users,phone'],
                'role' => ['required', Rule::in(['super_admin', 'admin', 'sub_admin', 'manager', 'product_manager', 'customer', 'technician'])],
                'password' => ['required', 'string', 'min:12'],
                'active' => ['boolean'],
            ]);
            $roleId = DB::table('roles')->where('name', $data['role'])->value('id');
            abort_unless($roleId, 422, 'The selected role is unavailable.');
            if ($data['role'] === 'super_admin') {
                $superRoleId = DB::table('roles')->where('name', 'super_admin')->value('id');
                abort_if(DB::table('users')->where('role_id', $superRoleId)->exists(), 422, 'Only one super administrator account is allowed.');
            }
            $user = User::create([
                'name' => $data['name'],
                'email' => $data['email'],
                'phone' => $data['phone'] ?? null,
                'role_id' => $roleId,
                'active' => $data['active'] ?? true,
                'password' => Hash::make($data['password']),
            ]);
            DB::table('activity_logs')->insert([
                'user_id' => $request->user()->id,
                'action' => 'created_user',
                'subject_type' => 'user',
                'subject_id' => $user->id,
                'changes' => json_encode(['role' => $data['role'], 'active' => $data['active'] ?? true]),
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            return response()->json([
                'data' => DB::table('users')->leftJoin('roles', 'roles.id', '=', 'users.role_id')
                    ->where('users.id', $user->id)
                    ->first(['users.id', 'users.name', 'users.email', 'users.phone', 'roles.name as role_name', 'users.active']),
            ], 201);
        });
        Route::put('/admin/users/{id}', function (Request $request, int $id) use ($superAdmin) {
            $superAdmin($request);
            $data = $request->validate([
                'role' => ['nullable', Rule::in(['super_admin', 'admin', 'sub_admin', 'manager', 'product_manager', 'customer', 'technician'])],
                'active' => ['nullable', 'boolean'],
            ]);
            $target = DB::table('users')->where('id', $id)->first();
            abort_unless($target, 404);
            abort_if($target->id === $request->user()->id && array_key_exists('role', $data), 422, 'You cannot change your own role.');
            if (($data['role'] ?? null) === 'super_admin') {
                $superRoleId = DB::table('roles')->where('name', 'super_admin')->value('id');
                abort_if(DB::table('users')->where('role_id', $superRoleId)->where('id', '!=', $target->id)->exists(), 422, 'Only one super administrator account is allowed.');
            }
            DB::transaction(function () use ($target, $data, $id, $request) {
                $updates = ['updated_at' => now()];
                if (array_key_exists('role', $data)) {
                    $updates['role_id'] = DB::table('roles')->where('name', $data['role'])->value('id');
                }
                if (Schema::hasColumn('users', 'active') && array_key_exists('active', $data)) {
                    $updates['active'] = $data['active'];
                }
                abort_if($target->id === auth()->id() && isset($updates['active']) && ! $updates['active'], 422, 'You cannot deactivate your own account.');
                DB::table('users')->where('id', $id)->update($updates);
                DB::table('activity_logs')->insert([
                    'user_id' => $request->user()->id,
                    'action' => 'updated_user',
                    'subject_type' => 'user',
                    'subject_id' => $target->id,
                    'changes' => json_encode($data),
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            });

            return response()->json(['data' => DB::table('users')->where('id', $id)->first(['id', 'name', 'email', 'phone', 'role_id', 'active'])]);
        });

        Route::delete('/admin/users/{id}', function (Request $request, int $id) use ($superAdmin) {
            $superAdmin($request);
            $target = DB::table('users')->where('id', $id)->first();
            abort_unless($target, 404);
            abort_if($target->id === $request->user()->id, 422, 'You cannot delete your own account.');
            $targetRole = DB::table('roles')->where('id', $target->role_id)->value('name');
            abort_if($targetRole === 'super_admin', 422, 'The super administrator account cannot be deleted.');
            DB::transaction(function () use ($target, $request) {
                DB::table('personal_access_tokens')->where('tokenable_type', User::class)->where('tokenable_id', $target->id)->delete();
                DB::table('activity_logs')->insert([
                    'user_id' => $request->user()->id,
                    'action' => 'deleted_user',
                    'subject_type' => 'user',
                    'subject_id' => $target->id,
                    'changes' => json_encode(['email' => $target->email]),
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
                DB::table('users')->where('id', $target->id)->delete();
            });

            return response()->json(['message' => 'User deleted']);
        });

        Route::get('/admin/profile', function (Request $request) use ($admin) {
            $admin($request);
            $user = $request->user();
            $roleName = DB::table('roles')->where('id', $user->role_id)->value('name');
            $activeTokens = DB::table('personal_access_tokens')
                ->where('tokenable_type', User::class)
                ->where('tokenable_id', $user->id)
                ->count();

            return response()->json(['data' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'phone' => $user->phone,
                'role_name' => $roleName,
                'active' => (bool) ($user->active ?? true),
                'active_sessions' => $activeTokens,
                'created_at' => $user->created_at,
            ]]);
        });
        Route::put('/admin/profile', function (Request $request) use ($admin) {
            $admin($request);
            $data = $request->validate([
                'name' => ['required', 'string', 'max:255'],
                'phone' => ['nullable', 'string', 'max:30', 'unique:users,phone,'.$request->user()->id],
            ]);
            DB::table('users')->where('id', $request->user()->id)->update([
                'name' => $data['name'],
                'phone' => $data['phone'] ?? null,
                'updated_at' => now(),
            ]);

            return response()->json(['data' => [
                'id' => $request->user()->id,
                'name' => $data['name'],
                'email' => $request->user()->email,
                'phone' => $data['phone'] ?? null,
            ]]);
        });

        Route::get('/admin/activity', function (Request $request) use ($superAdmin) {
            $superAdmin($request);
            $query = DB::table('activity_logs')
                ->leftJoin('users', 'users.id', '=', 'activity_logs.user_id')
                ->select(
                    'activity_logs.id',
                    'activity_logs.action',
                    'activity_logs.subject_type',
                    'activity_logs.subject_id',
                    'activity_logs.changes',
                    'activity_logs.created_at',
                    'users.name as user_name',
                    'users.email as user_email',
                )
                ->orderByDesc('activity_logs.id');

            return response()->json(['data' => $query->paginate((int) $request->query('per_page', 20))]);
        });

        Route::get('/admin/settings', function (Request $request) use ($admin) {
            $admin($request);

            return response()->json(['data' => DB::table('website_settings')->orderBy('key')->get()]);
        });
        Route::put('/admin/settings', function (Request $request) use ($admin) {
            $admin($request);
            $data = $request->validate([
                'business_name' => ['nullable', 'string', 'max:255'],
                'business_phone' => ['nullable', 'string', 'max:50'],
                'business_email' => ['nullable', 'email', 'max:255'],
                'business_address' => ['nullable', 'string', 'max:1000'],
                'working_hours' => ['nullable', 'string', 'max:1000'],
                'social_links' => ['nullable', 'array'],
                'currency' => ['nullable', 'string', 'max:10'],
            ]);
            foreach ($data as $key => $value) {
                DB::table('website_settings')->updateOrInsert(['key' => $key], [
                    'key' => $key,
                    'value' => is_array($value) ? json_encode($value) : $value,
                    'created_at' => now(), 'updated_at' => now(),
                ]);
            }

            return response()->json(['data' => DB::table('website_settings')->orderBy('key')->get()]);
        });

        Route::get('/auth/me', function (Request $request) {
            $user = $request->user();
            $user->role_name = DB::table('roles')->where('id', $user->role_id)->value('name');

            return response()->json(['data' => $user]);
        });
        Route::post('/auth/logout', function (Request $request) {
            $request->user()->currentAccessToken()->delete();

            return response()->json(['message' => 'Logged out']);
        });
        Route::put('/customer/password', function (Request $request) {
            $data = $request->validate([
                'current_password' => ['required', 'string'],
                'password' => ['required', 'string', 'min:12', 'confirmed'],
            ]);
            if (! Hash::check($data['current_password'], $request->user()->password)) {
                throw ValidationException::withMessages(['current_password' => 'The current password is incorrect.']);
            }
            $request->user()->update([
                'password' => Hash::make($data['password']),
                'updated_at' => now(),
            ]);
            $request->user()->tokens()->delete();
            DB::table('notifications')->insert([
                'user_id' => $request->user()->id,
                'type' => 'password_changed',
                'message' => 'Your EVEE account password was changed.',
                'read' => false,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            return response()->json(['message' => 'Password changed']);
        });

        Route::get('/customer/profile', function (Request $request) {
            $user = $request->user();
            $customer = DB::table('customers')->where('user_id', $user->id)->first();

            return response()->json(['data' => [
                'user' => $user,
                'customer' => $customer,
            ]]);
        });

        Route::put('/customer/profile', function (Request $request) {
            $data = $request->validate([
                'name' => ['required', 'string', 'max:255'],
                'phone' => ['nullable', 'string', 'max:30'],
            ]);
            $request->user()->update([
                'name' => $data['name'],
                'phone' => $data['phone'] ?? null,
                'updated_at' => now(),
            ]);
            $customer = DB::table('customers')->where('user_id', $request->user()->id)->first();
            if ($customer) {
                DB::table('customers')->where('id', $customer->id)->update([
                    'full_name' => $data['name'],
                    'phone' => $data['phone'] ?? $customer->phone,
                    'updated_at' => now(),
                ]);
            }

            return response()->json(['data' => ['user' => $request->user()->fresh(), 'customer' => DB::table('customers')->where('user_id', $request->user()->id)->first()]]);
        });

        Route::get('/customer/addresses', function (Request $request) {
            $customer = DB::table('customers')->where('user_id', $request->user()->id)->first();
            if (! $customer) {
                return response()->json(['data' => []]);
            }

            return response()->json(['data' => DB::table('customer_addresses')->where('customer_id', $customer->id)->orderByDesc('is_default')->orderByDesc('id')->get()]);
        });

        Route::post('/customer/addresses', function (Request $request) {
            $data = $request->validate([
                'label' => ['nullable', 'string', 'max:50'],
                'full_name' => ['required', 'string', 'max:255'],
                'phone' => ['required', 'string', 'max:30'],
                'country' => ['required', 'string', 'max:100'],
                'city' => ['required', 'string', 'max:100'],
                'address' => ['required', 'string', 'max:1000'],
                'postal_code' => ['nullable', 'string', 'max:30'],
                'delivery_instructions' => ['nullable', 'string', 'max:1000'],
                'is_default' => ['nullable', 'boolean'],
            ]);
            $customer = DB::table('customers')->where('user_id', $request->user()->id)->first();
            abort_unless($customer, 404);
            if (! empty($data['is_default'])) {
                DB::table('customer_addresses')->where('customer_id', $customer->id)->update(['is_default' => false]);
            }
            $id = DB::table('customer_addresses')->insertGetId([
                'customer_id' => $customer->id,
                'label' => $data['label'] ?? 'Home',
                'full_name' => $data['full_name'],
                'phone' => $data['phone'],
                'country' => $data['country'],
                'city' => $data['city'],
                'address' => $data['address'],
                'postal_code' => $data['postal_code'] ?? null,
                'delivery_instructions' => $data['delivery_instructions'] ?? null,
                'is_default' => ! empty($data['is_default']),
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            return response()->json(['data' => DB::table('customer_addresses')->where('id', $id)->first()], 201);
        });

        Route::get('/customer/orders', function (Request $request) {
            $customer = DB::table('customers')->where('user_id', $request->user()->id)->first();
            if (! $customer) {
                return response()->json(['data' => ['data' => [], 'total' => 0]]);
            }
            $orders = DB::table('orders')
                ->where('customer_id', $customer->id)
                ->orderByDesc('id')
                ->paginate(20);

            return response()->json(['data' => $orders]);
        });

        Route::get('/customer/orders/{id}', function (Request $request, int $id) {
            $customer = DB::table('customers')->where('user_id', $request->user()->id)->first();
            abort_unless($customer, 404);
            $order = DB::table('orders')->where('id', $id)->where('customer_id', $customer->id)->first();
            abort_unless($order, 404);
            $order->items = DB::table('order_items')->join('products', 'products.id', '=', 'order_items.product_id')->where('order_items.order_id', $id)->select('order_items.*', 'products.name as product_name', 'products.sku')->get();
            $order->timeline = DB::table('order_status_histories')->where('order_id', $id)->orderBy('id')->get();
            $order->invoice = DB::table('invoices')->where('order_id', $id)->first();

            return response()->json(['data' => $order]);
        });

        Route::get('/customer/invoices', function (Request $request) {
            $customer = DB::table('customers')->where('user_id', $request->user()->id)->first();
            if (! $customer) {
                return response()->json(['data' => ['data' => [], 'total' => 0]]);
            }
            $invoices = DB::table('invoices')->join('orders', 'orders.id', '=', 'invoices.order_id')->where('orders.customer_id', $customer->id)->select('invoices.*')->orderByDesc('invoices.id')->paginate(20);

            return response()->json(['data' => $invoices]);
        });

        Route::get('/customer/wishlist', function (Request $request) {
            $customer = DB::table('customers')->where('user_id', $request->user()->id)->first();
            if (! $customer) {
                return response()->json(['data' => []]);
            }
            $items = DB::table('wishlists')->join('products', 'products.id', '=', 'wishlists.product_id')->where('wishlists.customer_id', $customer->id)->select('products.*', 'wishlists.id as wishlist_id')->orderByDesc('wishlists.id')->get();

            return response()->json(['data' => $items]);
        });

        Route::post('/customer/wishlist/{productId}', function (Request $request, int $productId) {
            $customer = DB::table('customers')->where('user_id', $request->user()->id)->first();
            abort_unless($customer && DB::table('products')->where('id', $productId)->where('active', true)->exists(), 404);
            DB::table('wishlists')->updateOrInsert(
                ['customer_id' => $customer->id, 'product_id' => $productId],
                ['created_at' => now(), 'updated_at' => now()]
            );

            return response()->json(['message' => 'Added to wishlist']);
        });

        Route::delete('/customer/wishlist/{productId}', function (Request $request, int $productId) {
            $customer = DB::table('customers')->where('user_id', $request->user()->id)->first();
            abort_unless($customer, 404);
            DB::table('wishlists')->where('customer_id', $customer->id)->where('product_id', $productId)->delete();

            return response()->json(['message' => 'Removed from wishlist']);
        });

        Route::get('/notifications', function (Request $request) {
            $notifications = DB::table('notifications')->where('user_id', $request->user()->id)->orderByDesc('id')->paginate(20);

            return response()->json(['data' => $notifications]);
        });

        Route::post('/notifications/{id}/read', function (Request $request, int $id) {
            DB::table('notifications')->where('id', $id)->where('user_id', $request->user()->id)->update(['read' => true, 'updated_at' => now()]);

            return response()->json(['message' => 'Notification marked read']);
        });

        Route::get('/customer/bookings', function (Request $request) {
            $bookings = DB::table('appointments')->where('phone', $request->user()->phone)->orderByDesc('id')->paginate(20);

            return response()->json(['data' => $bookings]);
        });

        Route::get('/customer/bookings/{id}', function (Request $request, int $id) {
            $booking = DB::table('appointments')->where('id', $id)->where('phone', $request->user()->phone)->first();
            abort_unless($booking, 404);
            $booking->history = DB::table('appointment_status_histories')->where('appointment_id', $id)->orderBy('id')->get();
            unset($booking->technician_id);

            return response()->json(['data' => $booking]);
        });

        Route::post('/customer/bookings/{id}/cancel', function (Request $request, int $id) {
            $data = $request->validate(['reason' => ['nullable', 'string', 'max:1000']]);
            $booking = DB::table('appointments')->where('id', $id)->where('phone', $request->user()->phone)->first();
            abort_unless($booking, 404);
            abort_unless(in_array($booking->status, ['pending', 'confirmed'], true), 422);
            DB::table('appointments')->where('id', $id)->update([
                'status' => 'cancelled',
                'cancel_reason' => $data['reason'] ?? null,
                'updated_at' => now(),
            ]);
            DB::table('appointment_status_histories')->insert([
                'appointment_id' => $id,
                'status' => 'cancelled',
                'notes' => $data['reason'] ?? 'Cancelled by customer',
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            return response()->json(['data' => DB::table('appointments')->where('id', $id)->first()]);
        });

        Route::post('/reviews', function (Request $request) {
            $data = $request->validate([
                'product_id' => ['required', 'integer', 'exists:products,id'],
                'order_id' => ['nullable', 'integer', 'exists:orders,id'],
                'rating' => ['required', 'integer', 'min:1', 'max:5'],
                'title' => ['nullable', 'string', 'max:255'],
                'review' => ['required', 'string', 'max:5000'],
            ]);
            $customer = DB::table('customers')->where('user_id', $request->user()->id)->first();
            if (! $customer) {
                return response()->json(['message' => 'Customer profile is required.'], 422);
            }
            if (! empty($data['order_id'])) {
                abort_unless(DB::table('orders')->where('id', $data['order_id'])->where('customer_id', $customer->id)->exists(), 404);
            }
            $exists = DB::table('product_reviews')
                ->where('product_id', $data['product_id'])
                ->where('customer_id', $customer->id)
                ->where('order_id', $data['order_id'] ?? null)
                ->exists();
            if ($exists) {
                throw ValidationException::withMessages(['review' => 'A review for this product has already been submitted.']);
            }
            $id = DB::table('product_reviews')->insertGetId([
                'product_id' => $data['product_id'],
                'customer_id' => $customer->id,
                'order_id' => $data['order_id'] ?? null,
                'rating' => $data['rating'],
                'title' => $data['title'] ?? null,
                'review' => $data['review'],
                'status' => 'pending',
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            return response()->json(['data' => DB::table('product_reviews')->where('id', $id)->first()], 201);
        });

        Route::get('/technician/jobs', function (Request $request) {
            $role = DB::table('roles')->where('id', $request->user()->role_id)->value('name');
            abort_unless($role === 'technician', 403);
            $technicianId = DB::table('technicians')->where('user_id', $request->user()->id)->value('id');
            abort_unless($technicianId, 404);
            $jobs = DB::table('appointments')->where('technician_id', $technicianId)->orderByDesc('preferred_date')->paginate(20);

            return response()->json(['data' => $jobs]);
        });

        Route::get('/admin/sales', function (Request $request) {
            abort_unless(User::hasAdminRole(DB::table('roles')->where('id', $request->user()->role_id)->value('name')), 403);
            $sales = DB::table('orders')
                ->leftJoin('customers', 'customers.id', '=', 'orders.customer_id')
                ->select('orders.*', 'customers.full_name as linked_customer_name')
                ->when($request->query('search'), function ($query, $search) {
                    $query->where(function ($sub) use ($search) {
                        $sub->where('orders.reference', 'like', "%{$search}%")
                            ->orWhere('orders.customer_name', 'like', "%{$search}%")
                            ->orWhere('orders.phone', 'like', "%{$search}%");
                    });
                })
                ->when($request->query('status'), fn ($query, $status) => $query->where('orders.payment_status', $status))
                ->when($request->query('from'), fn ($query, $from) => $query->whereDate('orders.created_at', '>=', $from))
                ->when($request->query('to'), fn ($query, $to) => $query->whereDate('orders.created_at', '<=', $to))
                ->orderByDesc('orders.id')
                ->paginate((int) $request->query('per_page', 20));

            return response()->json(['data' => $sales]);
        });

        Route::post('/admin/sales', function (Request $request) {
            abort_unless(User::hasAdminRole(DB::table('roles')->where('id', $request->user()->role_id)->value('name')), 403);
            $data = $request->validate([
                'customer_id' => ['nullable', 'integer', 'exists:customers,id'],
                'customer_name' => ['required_without:customer_id', 'nullable', 'string', 'max:255'],
                'phone' => ['required_without:customer_id', 'nullable', 'string', 'max:30'],
                'address' => ['nullable', 'string', 'max:1000'],
                'items' => ['required', 'array', 'min:1'],
                'items.*.product_id' => ['required', 'integer', 'exists:products,id'],
                'items.*.quantity' => ['required', 'integer', 'min:1'],
                'discount' => ['nullable', 'numeric', 'min:0'],
                'tax_percent' => ['nullable', 'numeric', 'min:0', 'max:100'],
                'payment_method' => ['required', Rule::in(['Cash', 'Bank Transfer', 'Cash on Delivery', 'Card', 'Online Payment', 'Other'])],
                'payment_amount' => ['nullable', 'numeric', 'min:0'],
                'payment_reference' => ['nullable', 'string', 'max:255'],
                'currency' => ['nullable', 'string', 'size:3'],
            ]);

            $sale = DB::transaction(function () use ($data, $request) {
                $customerName = $data['customer_name'] ?? null;
                $phone = $data['phone'] ?? null;
                $address = $data['address'] ?? null;
                $customerId = $data['customer_id'] ?? null;
                if ($customerId) {
                    $customer = DB::table('customers')->where('id', $customerId)->first();
                    $customerName = $customerName ?: $customer->full_name;
                    $phone = $phone ?: $customer->phone;
                    $address = $address ?: $customer->address;
                } elseif ($customerName) {
                    $existingCustomer = $phone ? DB::table('customers')->where('phone', $phone)->first() : null;
                    if ($existingCustomer) {
                        $customerId = $existingCustomer->id;
                    } else {
                        $customerRoleId = DB::table('roles')->where('name', 'customer')->value('id');
                        $normalizedPhone = preg_replace('/[^0-9]/', '', (string) $phone);
                        $userEmail = 'customer-'.($normalizedPhone ?: Str::lower(Str::random(12))).'@evee.local';
                        $userId = DB::table('users')->where('phone', $phone)->value('id');
                        if (! $userId) {
                            $userId = DB::table('users')->insertGetId([
                                'name' => $customerName,
                                'email' => $userEmail,
                                'phone' => $phone,
                                'role_id' => $customerRoleId,
                                'password' => Hash::make(Str::random(32)),
                                'created_at' => now(),
                                'updated_at' => now(),
                            ]);
                        }
                        $customerId = DB::table('customers')->insertGetId([
                            'user_id' => $userId,
                            'full_name' => $customerName,
                            'phone' => $phone,
                            'address' => $address,
                            'created_at' => now(),
                            'updated_at' => now(),
                        ]);
                    }
                }

                $subtotalCents = 0;
                $itemRows = [];
                foreach ($data['items'] as $item) {
                    $product = DB::table('products')->where('id', $item['product_id'])->where('active', true)->lockForUpdate()->first();
                    if (! $product) {
                        throw ValidationException::withMessages(['items' => 'One or more products are unavailable.']);
                    }
                    $stock = (int) ($product->stock ?? 0);
                    if ($item['quantity'] > $stock) {
                        throw ValidationException::withMessages(['items' => "{$product->name} has insufficient stock."]);
                    }
                    $unitCents = (int) round(((float) $product->price) * 100);
                    $lineCents = $unitCents * (int) $item['quantity'];
                    $subtotalCents += $lineCents;
                    $itemRows[] = [
                        'product' => $product,
                        'quantity' => (int) $item['quantity'],
                        'unitCents' => $unitCents,
                        'lineCents' => $lineCents,
                    ];
                }

                $discountCents = (int) round(((float) ($data['discount'] ?? 0)) * 100);
                $taxCents = (int) round($subtotalCents * ((float) ($data['tax_percent'] ?? 0)) / 100);
                $grandCents = max(0, $subtotalCents - $discountCents + $taxCents);
                $paidCents = min($grandCents, (int) round(((float) ($data['payment_amount'] ?? 0)) * 100));
                $paymentStatus = $paidCents <= 0 ? 'unpaid' : ($paidCents >= $grandCents ? 'paid' : 'partially_paid');

                $reference = 'INV-'.strtoupper(Str::random(8));
                $orderId = DB::table('orders')->insertGetId([
                    'reference' => $reference,
                    'customer_id' => $customerId,
                    'subtotal' => number_format($subtotalCents / 100, 2, '.', ''),
                    'discount' => number_format($discountCents / 100, 2, '.', ''),
                    'tax' => number_format($taxCents / 100, 2, '.', ''),
                    'total' => number_format($grandCents / 100, 2, '.', ''),
                    'paid_amount' => number_format($paidCents / 100, 2, '.', ''),
                    'status' => 'confirmed',
                    'payment_status' => $paymentStatus,
                    'payment_method' => $data['payment_method'],
                    'customer_name' => $customerName,
                    'phone' => $phone,
                    'address' => $address,
                    'currency' => strtoupper($data['currency'] ?? 'PKR'),
                    'exchange_rate' => 1,
                    'created_by' => $request->user()->id,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);

                foreach ($itemRows as $row) {
                    DB::table('order_items')->insert([
                        'order_id' => $orderId,
                        'product_id' => $row['product']->id,
                        'quantity' => $row['quantity'],
                        'unit_price' => number_format($row['unitCents'] / 100, 2, '.', ''),
                        'total' => number_format($row['lineCents'] / 100, 2, '.', ''),
                        'created_at' => now(),
                        'updated_at' => now(),
                    ]);
                    DB::table('products')->where('id', $row['product']->id)->update([
                        'stock' => DB::raw('stock - '.(int) $row['quantity']),
                        'updated_at' => now(),
                    ]);
                    DB::table('stock_movements')->insert([
                        'product_id' => $row['product']->id,
                        'user_id' => $request->user()->id,
                        'type' => 'sale',
                        'quantity' => -((int) $row['quantity']),
                        'reason' => 'Sale '.$reference,
                        'created_at' => now(),
                        'updated_at' => now(),
                    ]);
                }

                if ($paidCents > 0) {
                    $transactionReference = 'TXN-'.strtoupper(Str::random(10));
                    DB::table('payments')->insert([
                        'order_id' => $orderId,
                        'amount' => number_format($paidCents / 100, 2, '.', ''),
                        'method' => $data['payment_method'],
                        'status' => 'verified',
                        'reference' => $data['payment_reference'] ?? $transactionReference,
                        'direction' => 'in',
                        'currency' => strtoupper($data['currency'] ?? 'PKR'),
                        'created_at' => now(),
                        'updated_at' => now(),
                    ]);
                    DB::table('financial_transactions')->insert([
                        'reference' => $transactionReference,
                        'direction' => 'in',
                        'type' => 'sale_payment',
                        'amount' => number_format($paidCents / 100, 2, '.', ''),
                        'currency' => strtoupper($data['currency'] ?? 'PKR'),
                        'exchange_rate' => 1,
                        'payment_method' => $data['payment_method'],
                        'payment_reference' => $data['payment_reference'] ?? null,
                        'order_id' => $orderId,
                        'customer_id' => $customerId,
                        'notes' => 'Payment recorded for sale '.$reference,
                        'created_by' => $request->user()->id,
                        'created_at' => now(),
                        'updated_at' => now(),
                    ]);
                }

                $snapshot = [
                    'invoice_number' => $reference,
                    'invoice_date' => now()->toDateString(),
                    'currency' => strtoupper($data['currency'] ?? 'PKR'),
                    'exchange_rate' => 1,
                    'customer' => ['name' => $customerName, 'phone' => $phone, 'address' => $address],
                    'items' => array_map(fn ($row) => [
                        'product_name' => $row['product']->name,
                        'sku' => $row['product']->sku ?? null,
                        'quantity' => $row['quantity'],
                        'unit_price' => number_format($row['unitCents'] / 100, 2, '.', ''),
                        'discount' => '0.00',
                        'tax' => '0.00',
                        'total' => number_format($row['lineCents'] / 100, 2, '.', ''),
                    ], $itemRows),
                    'subtotal' => number_format($subtotalCents / 100, 2, '.', ''),
                    'discount' => number_format($discountCents / 100, 2, '.', ''),
                    'tax' => number_format($taxCents / 100, 2, '.', ''),
                    'grand_total' => number_format($grandCents / 100, 2, '.', ''),
                    'paid_amount' => number_format($paidCents / 100, 2, '.', ''),
                    'remaining_amount' => number_format(($grandCents - $paidCents) / 100, 2, '.', ''),
                    'payment_status' => $paymentStatus,
                ];
                DB::table('orders')->where('id', $orderId)->update([
                    'invoice_snapshot' => json_encode($snapshot),
                    'updated_at' => now(),
                ]);
                DB::table('invoices')->insert([
                    'reference' => $reference,
                    'order_id' => $orderId,
                    'subtotal' => number_format($subtotalCents / 100, 2, '.', ''),
                    'tax' => number_format($taxCents / 100, 2, '.', ''),
                    'total' => number_format($grandCents / 100, 2, '.', ''),
                    'status' => $paymentStatus,
                    'snapshot' => json_encode($snapshot),
                    'paid_amount' => number_format($paidCents / 100, 2, '.', ''),
                    'remaining_amount' => number_format(($grandCents - $paidCents) / 100, 2, '.', ''),
                    'currency' => strtoupper($data['currency'] ?? 'PKR'),
                    'exchange_rate' => 1,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
                DB::table('activity_logs')->insert([
                    'user_id' => $request->user()->id,
                    'action' => 'sale_created',
                    'subject_type' => 'order',
                    'subject_id' => $orderId,
                    'changes' => json_encode(['reference' => $reference, 'total' => $grandCents / 100]),
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);

                return DB::table('orders')->where('id', $orderId)->first();
            });

            return response()->json(['data' => $sale], 201);
        });

        Route::get('/admin/sales/{id}', function (Request $request, int $id) {
            abort_unless(User::hasAdminRole(DB::table('roles')->where('id', $request->user()->role_id)->value('name')), 403);
            $sale = DB::table('orders')->where('id', $id)->first();
            abort_unless($sale, 404);
            $sale->items = DB::table('order_items')
                ->join('products', 'products.id', '=', 'order_items.product_id')
                ->where('order_items.order_id', $id)
                ->select('order_items.*', 'products.name as product_name', 'products.sku')
                ->get();
            $sale->payments = DB::table('payments')->where('order_id', $id)->orderByDesc('id')->get();

            return response()->json(['data' => $sale]);
        });

        Route::get('/admin/invoices', function (Request $request) {
            abort_unless(User::hasAdminRole(DB::table('roles')->where('id', $request->user()->role_id)->value('name')), 403);
            $invoices = DB::table('invoices')
                ->leftJoin('orders', 'orders.id', '=', 'invoices.order_id')
                ->select('invoices.*', 'orders.customer_name', 'orders.phone')
                ->when($request->query('search'), fn ($query, $search) => $query->where('invoices.reference', 'like', "%{$search}%"))
                ->when($request->query('status'), fn ($query, $status) => $query->where('invoices.status', $status))
                ->orderByDesc('invoices.id')
                ->paginate((int) $request->query('per_page', 20));

            return response()->json(['data' => $invoices]);
        });

        Route::get('/admin/invoices/{id}', function (Request $request, int $id) {
            abort_unless(User::hasAdminRole(DB::table('roles')->where('id', $request->user()->role_id)->value('name')), 403);
            $invoice = DB::table('invoices')->where('id', $id)->first();
            abort_unless($invoice, 404);
            $invoice->snapshot = $invoice->snapshot ? json_decode($invoice->snapshot, true) : null;

            return response()->json(['data' => $invoice]);
        });

        Route::get('/admin/suppliers', function (Request $request) {
            abort_unless(User::hasAdminRole(DB::table('roles')->where('id', $request->user()->role_id)->value('name')), 403);

            return response()->json(['data' => DB::table('suppliers')
                ->when($request->query('search'), fn ($query, $search) => $query->where(function ($sub) use ($search) {
                    $sub->where('business_name', 'like', "%{$search}%")->orWhere('phone', 'like', "%{$search}%");
                }))
                ->orderBy('business_name')->paginate(20)]);
        });

        Route::post('/admin/suppliers', function (Request $request) {
            abort_unless(User::hasAdminRole(DB::table('roles')->where('id', $request->user()->role_id)->value('name')), 403);
            $data = $request->validate([
                'business_name' => ['required', 'string', 'max:255'],
                'contact_name' => ['nullable', 'string', 'max:255'],
                'email' => ['nullable', 'email', 'max:255'],
                'phone' => ['required', 'string', 'max:30'],
                'address' => ['nullable', 'string', 'max:1000'],
                'notes' => ['nullable', 'string', 'max:5000'],
            ]);
            $id = DB::table('suppliers')->insertGetId([...$data, 'active' => true, 'created_at' => now(), 'updated_at' => now()]);

            return response()->json(['data' => DB::table('suppliers')->where('id', $id)->first()], 201);
        });

        Route::get('/admin/purchases', function (Request $request) {
            abort_unless(User::hasAdminRole(DB::table('roles')->where('id', $request->user()->role_id)->value('name')), 403);
            $purchases = DB::table('purchases')
                ->join('suppliers', 'suppliers.id', '=', 'purchases.supplier_id')
                ->select('purchases.*', 'suppliers.business_name')
                ->when($request->query('status'), fn ($query, $status) => $query->where('purchases.status', $status))
                ->when($request->query('from'), fn ($query, $from) => $query->whereDate('purchases.created_at', '>=', $from))
                ->when($request->query('to'), fn ($query, $to) => $query->whereDate('purchases.created_at', '<=', $to))
                ->orderByDesc('purchases.id')
                ->paginate(20);

            return response()->json(['data' => $purchases]);
        });

        Route::post('/admin/purchases', function (Request $request) {
            abort_unless(User::hasAdminRole(DB::table('roles')->where('id', $request->user()->role_id)->value('name')), 403);
            $data = $request->validate([
                'supplier_id' => ['required', 'integer', 'exists:suppliers,id'],
                'supplier_invoice_number' => ['nullable', 'string', 'max:255'],
                'items' => ['required', 'array', 'min:1'],
                'items.*.product_id' => ['required', 'integer', 'exists:products,id'],
                'items.*.quantity' => ['required', 'integer', 'min:1'],
                'items.*.unit_cost' => ['required', 'numeric', 'min:0'],
                'discount' => ['nullable', 'numeric', 'min:0'],
                'tax_percent' => ['nullable', 'numeric', 'min:0', 'max:100'],
                'payment_amount' => ['nullable', 'numeric', 'min:0'],
                'payment_method' => ['nullable', 'string', 'max:100'],
                'payment_reference' => ['nullable', 'string', 'max:255'],
                'currency' => ['nullable', 'string', 'size:3'],
                'notes' => ['nullable', 'string', 'max:5000'],
            ]);
            $purchase = DB::transaction(function () use ($data, $request) {
                $subtotalCents = 0;
                $itemRows = [];
                foreach ($data['items'] as $item) {
                    $unitCents = (int) round(((float) $item['unit_cost']) * 100);
                    $lineCents = $unitCents * (int) $item['quantity'];
                    $subtotalCents += $lineCents;
                    $itemRows[] = ['product_id' => $item['product_id'], 'quantity' => (int) $item['quantity'], 'unitCents' => $unitCents, 'lineCents' => $lineCents];
                }
                $discountCents = (int) round(((float) ($data['discount'] ?? 0)) * 100);
                $taxCents = (int) round($subtotalCents * ((float) ($data['tax_percent'] ?? 0)) / 100);
                $grandCents = max(0, $subtotalCents - $discountCents + $taxCents);
                $paidCents = min($grandCents, (int) round(((float) ($data['payment_amount'] ?? 0)) * 100));
                $reference = 'PO-'.strtoupper(Str::random(8));
                $paymentStatus = $paidCents <= 0 ? 'unpaid' : ($paidCents >= $grandCents ? 'paid' : 'partially_paid');
                $purchaseId = DB::table('purchases')->insertGetId([
                    'reference' => $reference,
                    'supplier_id' => $data['supplier_id'],
                    'supplier_invoice_number' => $data['supplier_invoice_number'] ?? null,
                    'status' => 'draft',
                    'subtotal' => number_format($subtotalCents / 100, 2, '.', ''),
                    'discount' => number_format($discountCents / 100, 2, '.', ''),
                    'tax' => number_format($taxCents / 100, 2, '.', ''),
                    'total' => number_format($grandCents / 100, 2, '.', ''),
                    'paid_amount' => number_format($paidCents / 100, 2, '.', ''),
                    'payment_status' => $paymentStatus,
                    'payment_method' => $data['payment_method'] ?? null,
                    'payment_reference' => $data['payment_reference'] ?? null,
                    'currency' => strtoupper($data['currency'] ?? 'PKR'),
                    'exchange_rate' => 1,
                    'notes' => $data['notes'] ?? null,
                    'created_by' => $request->user()->id,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
                foreach ($itemRows as $row) {
                    DB::table('purchase_items')->insert([
                        'purchase_id' => $purchaseId,
                        'product_id' => $row['product_id'],
                        'quantity' => $row['quantity'],
                        'received_quantity' => 0,
                        'unit_cost' => number_format($row['unitCents'] / 100, 2, '.', ''),
                        'discount' => 0,
                        'tax' => 0,
                        'total' => number_format($row['lineCents'] / 100, 2, '.', ''),
                        'created_at' => now(),
                        'updated_at' => now(),
                    ]);
                }
                if ($paidCents > 0) {
                    DB::table('financial_transactions')->insert([
                        'reference' => 'TXN-'.strtoupper(Str::random(10)),
                        'direction' => 'out',
                        'type' => 'purchase_payment',
                        'amount' => number_format($paidCents / 100, 2, '.', ''),
                        'currency' => strtoupper($data['currency'] ?? 'PKR'),
                        'exchange_rate' => 1,
                        'payment_method' => $data['payment_method'] ?? 'Bank Transfer',
                        'payment_reference' => $data['payment_reference'] ?? null,
                        'purchase_id' => $purchaseId,
                        'supplier_id' => $data['supplier_id'],
                        'created_by' => $request->user()->id,
                        'created_at' => now(),
                        'updated_at' => now(),
                    ]);
                }

                return DB::table('purchases')->where('id', $purchaseId)->first();
            });

            return response()->json(['data' => $purchase], 201);
        });

        Route::post('/admin/purchases/{id}/receive', function (Request $request, int $id) {
            abort_unless(User::hasAdminRole(DB::table('roles')->where('id', $request->user()->role_id)->value('name')), 403);
            $data = $request->validate([
                'items' => ['required', 'array', 'min:1'],
                'items.*.product_id' => ['required', 'integer', 'exists:products,id'],
                'items.*.quantity' => ['required', 'integer', 'min:1'],
            ]);
            $purchase = DB::transaction(function () use ($data, $request, $id) {
                abort_unless(DB::table('purchases')->where('id', $id)->whereIn('status', ['draft', 'ordered', 'partially_received'])->exists(), 404);
                foreach ($data['items'] as $receive) {
                    $item = DB::table('purchase_items')->where('purchase_id', $id)->where('product_id', $receive['product_id'])->lockForUpdate()->first();
                    abort_unless($item, 422);
                    $remaining = (int) $item->quantity - (int) $item->received_quantity;
                    if ($receive['quantity'] > $remaining) {
                        throw ValidationException::withMessages(['items' => 'Received quantity exceeds the purchase quantity.']);
                    }
                    DB::table('purchase_items')->where('id', $item->id)->update(['received_quantity' => DB::raw('received_quantity + '.(int) $receive['quantity']), 'updated_at' => now()]);
                    DB::table('products')->where('id', $item->product_id)->update(['stock' => DB::raw('stock + '.(int) $receive['quantity']), 'updated_at' => now()]);
                    DB::table('stock_movements')->insert([
                        'product_id' => $item->product_id,
                        'user_id' => $request->user()->id,
                        'type' => 'purchase_receive',
                        'quantity' => (int) $receive['quantity'],
                        'reason' => 'Purchase '.DB::table('purchases')->where('id', $id)->value('reference'),
                        'created_at' => now(),
                        'updated_at' => now(),
                    ]);
                }
                $totalQty = (int) DB::table('purchase_items')->where('purchase_id', $id)->sum('quantity');
                $receivedQty = (int) DB::table('purchase_items')->where('purchase_id', $id)->sum('received_quantity');
                DB::table('purchases')->where('id', $id)->update([
                    'status' => $receivedQty >= $totalQty ? 'received' : 'partially_received',
                    'updated_at' => now(),
                ]);

                return DB::table('purchases')->where('id', $id)->first();
            });

            return response()->json(['data' => $purchase]);
        });

        Route::get('/admin/expense-categories', fn () => response()->json([
            'data' => DB::table('expense_categories')->where('active', true)->orderBy('name')->get(),
        ]));

        Route::post('/admin/expense-categories', function (Request $request) {
            abort_unless(User::hasAdminRole(DB::table('roles')->where('id', $request->user()->role_id)->value('name')), 403);
            $data = $request->validate(['name' => ['required', 'string', 'max:255', 'unique:expense_categories,name']]);
            $slug = Str::slug($data['name']);
            $id = DB::table('expense_categories')->insertGetId([
                'name' => $data['name'],
                'slug' => $slug,
                'active' => true,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            return response()->json(['data' => DB::table('expense_categories')->where('id', $id)->first()], 201);
        });

        Route::get('/admin/expenses', function (Request $request) {
            abort_unless(User::hasAdminRole(DB::table('roles')->where('id', $request->user()->role_id)->value('name')), 403);
            $expenses = DB::table('expenses')
                ->join('expense_categories', 'expense_categories.id', '=', 'expenses.expense_category_id')
                ->select('expenses.*', 'expense_categories.name as category_name')
                ->when($request->query('category_id'), fn ($query, $category) => $query->where('expenses.expense_category_id', $category))
                ->when($request->query('from'), fn ($query, $from) => $query->whereDate('expenses.expense_date', '>=', $from))
                ->when($request->query('to'), fn ($query, $to) => $query->whereDate('expenses.expense_date', '<=', $to))
                ->orderByDesc('expenses.expense_date')
                ->orderByDesc('expenses.id')
                ->paginate(20);

            return response()->json(['data' => $expenses]);
        });

        Route::post('/admin/expenses', function (Request $request) {
            abort_unless(User::hasAdminRole(DB::table('roles')->where('id', $request->user()->role_id)->value('name')), 403);
            $data = $request->validate([
                'expense_category_id' => ['required', 'integer', 'exists:expense_categories,id'],
                'description' => ['required', 'string', 'max:1000'],
                'amount' => ['required', 'numeric', 'gt:0'],
                'currency' => ['nullable', 'string', 'size:3'],
                'expense_date' => ['required', 'date'],
                'payment_method' => ['required', 'string', 'max:100'],
                'reference_number' => ['nullable', 'string', 'max:255'],
            ]);
            $expense = DB::transaction(function () use ($data, $request) {
                $amountCents = (int) round(((float) $data['amount']) * 100);
                $id = DB::table('expenses')->insertGetId([
                    'reference' => 'EXP-'.strtoupper(Str::random(8)),
                    'expense_category_id' => $data['expense_category_id'],
                    'description' => $data['description'],
                    'amount' => number_format($amountCents / 100, 2, '.', ''),
                    'currency' => strtoupper($data['currency'] ?? 'PKR'),
                    'exchange_rate' => 1,
                    'expense_date' => $data['expense_date'],
                    'payment_method' => $data['payment_method'],
                    'reference_number' => $data['reference_number'] ?? null,
                    'status' => 'approved',
                    'created_by' => $request->user()->id,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
                DB::table('financial_transactions')->insert([
                    'reference' => 'TXN-'.strtoupper(Str::random(10)),
                    'direction' => 'out',
                    'type' => 'expense',
                    'amount' => number_format($amountCents / 100, 2, '.', ''),
                    'currency' => strtoupper($data['currency'] ?? 'PKR'),
                    'exchange_rate' => 1,
                    'payment_method' => $data['payment_method'],
                    'payment_reference' => $data['reference_number'] ?? null,
                    'notes' => $data['description'],
                    'created_by' => $request->user()->id,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
                DB::table('activity_logs')->insert([
                    'user_id' => $request->user()->id,
                    'action' => 'expense_created',
                    'subject_type' => 'expense',
                    'subject_id' => $id,
                    'changes' => json_encode(['amount' => $amountCents / 100]),
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);

                return DB::table('expenses')->where('id', $id)->first();
            });

            return response()->json(['data' => $expense], 201);
        });

        Route::get('/admin/transactions', function (Request $request) {
            abort_unless(User::hasAdminRole(DB::table('roles')->where('id', $request->user()->role_id)->value('name')), 403);
            $transactions = DB::table('financial_transactions')
                ->when($request->query('type'), fn ($query, $type) => $query->where('type', $type))
                ->when($request->query('from'), fn ($query, $from) => $query->whereDate('created_at', '>=', $from))
                ->when($request->query('to'), fn ($query, $to) => $query->whereDate('created_at', '<=', $to))
                ->orderByDesc('id')
                ->paginate(20);

            return response()->json(['data' => $transactions]);
        });

        Route::get('/admin/reports/sales', function (Request $request) {
            abort_unless(User::hasAdminRole(DB::table('roles')->where('id', $request->user()->role_id)->value('name')), 403);
            $from = $request->query('from');
            $to = $request->query('to');
            $sales = DB::table('orders')->when($from, fn ($q) => $q->whereDate('created_at', '>=', $from))->when($to, fn ($q) => $q->whereDate('created_at', '<=', $to));
            $clone = (clone $sales);
            $trend = (clone $sales)->selectRaw('DATE(created_at) as period')
                ->selectRaw('SUM(total) as total')
                ->groupBy('period')->orderBy('period')->get();

            return response()->json(['data' => [
                'gross_sales' => (float) $clone->sum('subtotal'),
                'discounts' => (float) $clone->sum('discount'),
                'net_sales' => (float) $clone->sum('subtotal') - (float) $clone->sum('discount'),
                'taxes' => (float) $clone->sum('tax'),
                'payments_received' => (float) $clone->sum('paid_amount'),
                'outstanding' => (float) $clone->sum('total') - (float) $clone->sum('paid_amount'),
                'refunds' => (float) DB::table('financial_transactions')->where('type', 'refund')->when($from, fn ($q) => $q->whereDate('created_at', '>=', $from))->when($to, fn ($q) => $q->whereDate('created_at', '<=', $to))->sum('amount'),
                'trend' => $trend,
            ]]);
        });

        Route::get('/admin/reports/profitability', function (Request $request) {
            abort_unless(User::hasAdminRole(DB::table('roles')->where('id', $request->user()->role_id)->value('name')), 403);
            $from = $request->query('from');
            $to = $request->query('to');
            $sales = DB::table('orders')->when($from, fn ($q) => $q->whereDate('created_at', '>=', $from))->when($to, fn ($q) => $q->whereDate('created_at', '<=', $to));
            $purchaseCosts = (float) DB::table('purchase_items')->join('purchases', 'purchases.id', '=', 'purchase_items.purchase_id')->when($from, fn ($q) => $q->whereDate('purchases.created_at', '>=', $from))->when($to, fn ($q) => $q->whereDate('purchases.created_at', '<=', $to))->sum(DB::raw('purchase_items.unit_cost * purchase_items.received_quantity'));
            $expenses = (float) DB::table('expenses')->when($from, fn ($q) => $q->whereDate('expense_date', '>=', $from))->when($to, fn ($q) => $q->whereDate('expense_date', '<=', $to))->sum('amount');
            $grossSales = (float) $sales->sum('subtotal') - (float) $sales->sum('discount');

            return response()->json(['data' => [
                'gross_sales' => $grossSales,
                'purchase_costs' => $purchaseCosts,
                'operating_expenses' => $expenses,
                'gross_profit' => $grossSales - $purchaseCosts,
                'estimated_net_operating_profit' => $grossSales - $purchaseCosts - $expenses,
            ]]);
        });

        Route::get('/admin/reports/purchases', function (Request $request) {
            abort_unless(User::hasAdminRole(DB::table('roles')->where('id', $request->user()->role_id)->value('name')), 403);
            $from = $request->query('from');
            $to = $request->query('to');
            $purchases = DB::table('purchases')
                ->when($from, fn ($q) => $q->whereDate('created_at', '>=', $from))
                ->when($to, fn ($q) => $q->whereDate('created_at', '<=', $to));
            $trend = (clone $purchases)->selectRaw('DATE(created_at) as period')->selectRaw('SUM(total) as total')->groupBy('period')->orderBy('period')->get();

            return response()->json(['data' => [
                'purchase_total' => (float) $purchases->sum('total'),
                'paid' => (float) $purchases->sum('paid_amount'),
                'outstanding' => (float) $purchases->sum(DB::raw('total - paid_amount')),
                'trend' => $trend,
            ]]);
        });

        Route::get('/admin/reports/expenses', function (Request $request) {
            abort_unless(User::hasAdminRole(DB::table('roles')->where('id', $request->user()->role_id)->value('name')), 403);
            $from = $request->query('from');
            $to = $request->query('to');
            $expenses = DB::table('expenses')
                ->join('expense_categories', 'expense_categories.id', '=', 'expenses.expense_category_id')
                ->when($from, fn ($q) => $q->whereDate('expenses.expense_date', '>=', $from))
                ->when($to, fn ($q) => $q->whereDate('expenses.expense_date', '<=', $to));
            $breakdown = (clone $expenses)->select('expense_categories.name')->selectRaw('SUM(expenses.amount) as total')->groupBy('expense_categories.name')->orderByDesc('total')->get();

            return response()->json(['data' => [
                'expense_total' => (float) $expenses->sum('expenses.amount'),
                'breakdown' => $breakdown,
            ]]);
        });

        Route::get('/admin/reports/export', function (Request $request) {
            abort_unless(User::hasAdminRole(DB::table('roles')->where('id', $request->user()->role_id)->value('name')), 403);
            $format = strtolower($request->query('format', 'csv'));
            abort_unless(in_array($format, ['csv', 'pdf', 'xlsx'], true), 422);
            $type = strtolower($request->query('type', 'sales'));
            $rows = match ($type) {
                'purchases' => DB::table('purchases')->join('suppliers', 'suppliers.id', '=', 'purchases.supplier_id')->select('purchases.reference', 'suppliers.business_name', 'purchases.status', 'purchases.total', 'purchases.paid_amount', 'purchases.created_at')->get(),
                'expenses' => DB::table('expenses')->join('expense_categories', 'expense_categories.id', '=', 'expenses.expense_category_id')->select('expenses.reference', 'expense_categories.name', 'expenses.description', 'expenses.amount', 'expenses.expense_date')->get(),
                'invoices' => DB::table('invoices')->select('reference', 'subtotal', 'tax', 'total', 'status', 'paid_amount', 'remaining_amount', 'created_at')->get(),
                default => DB::table('orders')->select('reference', 'customer_name', 'phone', 'subtotal', 'discount', 'tax', 'total', 'paid_amount', 'payment_status', 'created_at')->get(),
            };
            $headers = $rows->isEmpty() ? ['No records'] : array_keys((array) $rows->first());
            if ($format === 'xlsx') {
                $spreadsheet = new Spreadsheet;
                $sheet = $spreadsheet->getActiveSheet();
                $sheet->setTitle('EVEE '.ucfirst($type));
                foreach ($headers as $index => $header) {
                    $sheet->setCellValue([$index + 1, 1], $header);
                }
                $sheet->getStyle('A1:'.$sheet->getHighestColumn().'1')->getFont()->setBold(true);
                $rowNumber = 2;
                foreach ($rows as $row) {
                    $columnNumber = 1;
                    foreach (array_values((array) $row) as $value) {
                        $sheet->setCellValue([$columnNumber, $rowNumber], $value);
                        $columnNumber++;
                    }
                    $rowNumber++;
                }
                foreach (range('A', $sheet->getHighestColumn()) as $column) {
                    $sheet->getColumnDimension($column)->setAutoSize(true);
                }
                $tempPath = tempnam(sys_get_temp_dir(), 'evee-xlsx-');
                IOFactory::createWriter($spreadsheet, 'Xlsx')->save($tempPath);

                return response()->download($tempPath, 'evee-'.$type.'-'.now()->format('Y-m-d').'.xlsx', [
                    'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                ]);
            }
            if ($format === 'pdf') {
                $html = '<html><head><meta charset="UTF-8"><style>body{font-family:sans-serif;font-size:11px}h1{color:#003d20}table{border-collapse:collapse;width:100%}th,td{border:1px solid #cbd5c8;padding:6px;text-align:left}th{background:#e8f7e0}</style></head><body><h1>EVEE - '.htmlspecialchars(ucfirst($type)).' Report</h1><table><thead><tr>';
                foreach ($headers as $header) {
                    $html .= '<th>'.htmlspecialchars((string) $header).'</th>';
                }
                $html .= '</tr></thead><tbody>';
                foreach ($rows as $row) {
                    $html .= '<tr>';
                    foreach (array_values((array) $row) as $value) {
                        $html .= '<td>'.htmlspecialchars((string) $value).'</td>';
                    }
                    $html .= '</tr>';
                }
                $html .= '</tbody></table></body></html>';
                $pdf = app('dompdf.wrapper')->loadHTML($html)->setPaper('a4', 'landscape');

                return $pdf->download('evee-'.$type.'-'.now()->format('Y-m-d').'.pdf');
            }
            $lines = [implode(',', array_map(fn ($header) => '"'.str_replace('"', '""', $header).'"', $headers))];
            foreach ($rows as $row) {
                $lines[] = implode(',', array_map(fn ($value) => '"'.str_replace('"', '""', (string) $value).'"', array_values((array) $row)));
            }
            $csv = implode("\r\n", $lines);

            return response($csv, 200, [
                'Content-Type' => 'text/csv; charset=UTF-8',
                'Content-Disposition' => 'attachment; filename="evee-'.$type.'-'.now()->format('Y-m-d').'.csv"',
            ]);
        });

        Route::get('/admin/reviews', function (Request $request) {
            abort_unless(User::hasAdminRole(DB::table('roles')->where('id', $request->user()->role_id)->value('name')), 403);
            $reviews = DB::table('product_reviews')
                ->join('products', 'products.id', '=', 'product_reviews.product_id')
                ->leftJoin('customers', 'customers.id', '=', 'product_reviews.customer_id')
                ->select('product_reviews.*', 'products.name as product_name', 'customers.full_name as customer_name')
                ->when($request->query('status'), fn ($query, $status) => $query->where('product_reviews.status', $status))
                ->orderByDesc('product_reviews.id')
                ->paginate(20);

            return response()->json(['data' => $reviews]);
        });

        Route::post('/admin/reviews/{id}/moderate', function (Request $request, int $id) {
            abort_unless(User::hasAdminRole(DB::table('roles')->where('id', $request->user()->role_id)->value('name')), 403);
            $data = $request->validate(['status' => ['required', Rule::in(['approved', 'rejected'])]]);
            abort_unless(DB::table('product_reviews')->where('id', $id)->exists(), 404);
            DB::table('product_reviews')->where('id', $id)->update(['status' => $data['status'], 'updated_at' => now()]);

            return response()->json(['data' => DB::table('product_reviews')->where('id', $id)->first()]);
        });

        Route::put('/admin/cms/home', function (Request $request) {
            abort_unless(User::hasAdminRole(DB::table('roles')->where('id', $request->user()->role_id)->value('name')), 403);
            $data = $request->validate([
                'key' => ['required', 'string', 'max:100'],
                'title' => ['nullable', 'string', 'max:255'],
                'subtitle' => ['nullable', 'string', 'max:1000'],
                'background_image' => ['nullable', 'string', 'max:1000'],
                'cta_label' => ['nullable', 'string', 'max:100'],
                'cta_url' => ['nullable', 'string', 'max:500'],
                'payload' => ['nullable', 'array'],
                'active' => ['nullable', 'boolean'],
            ]);
            $values = [
                'key' => $data['key'],
                'title' => $data['title'] ?? null,
                'subtitle' => $data['subtitle'] ?? null,
                'background_image' => $data['background_image'] ?? null,
                'cta_label' => $data['cta_label'] ?? null,
                'cta_url' => $data['cta_url'] ?? null,
                'payload' => isset($data['payload']) ? json_encode($data['payload']) : null,
                'active' => $data['active'] ?? true,
                'updated_at' => now(),
            ];
            DB::table('cms_sections')->updateOrInsert(['key' => $data['key']], $values + ['created_at' => now()]);

            return response()->json(['data' => DB::table('cms_sections')->where('key', $data['key'])->first()]);
        });

        Route::get('/admin/site-media', function (Request $request) {
            abort_unless(User::hasAdminRole(DB::table('roles')->where('id', $request->user()->role_id)->value('name')), 403);
            $media = DB::table('site_media')
                ->orderBy('placement')
                ->orderBy('slot')
                ->orderBy('sort_order')
                ->orderBy('id')
                ->get()
                ->map(fn ($item) => [
                    'id' => $item->id,
                    'placement' => $item->placement,
                    'slot' => $item->slot,
                    'media_type' => $item->media_type,
                    'media_url' => Storage::disk(config('filesystems.site_media', 'public'))->url($item->file_path),
                    'title' => $item->title,
                    'subtitle' => $item->subtitle,
                    'description' => $item->description,
                    'alt_text' => $item->alt_text,
                    'cta_label' => $item->cta_label,
                    'cta_url' => $item->cta_url,
                    'sort_order' => $item->sort_order,
                    'is_active' => (bool) $item->is_active,
                    'created_at' => $item->created_at,
                    'updated_at' => $item->updated_at,
                ]);

            return response()->json(['data' => $media]);
        });

        Route::post('/admin/site-media', function (Request $request) {
            abort_unless(User::hasAdminRole(DB::table('roles')->where('id', $request->user()->role_id)->value('name')), 403);
            $data = $request->validate([
                'placement' => ['required', Rule::in(['hero', 'card', 'banner', 'gallery'])],
                'slot' => ['nullable', 'integer', 'min:1', 'max:4'],
                'title' => ['required', 'string', 'max:255'],
                'subtitle' => ['nullable', 'string', 'max:255'],
                'description' => ['nullable', 'string', 'max:3000'],
                'alt_text' => ['nullable', 'string', 'max:500'],
                'cta_label' => ['nullable', 'string', 'max:100'],
                'cta_url' => ['nullable', 'string', 'max:1000'],
                'sort_order' => ['nullable', 'integer', 'min:0', 'max:100000'],
                'is_active' => ['required', 'boolean'],
                'file' => ['required', 'file', 'mimes:jpg,jpeg,png,webp,gif,mp4,webm,mov', 'max:51200'],
            ]);

            if ($data['placement'] === 'hero' && empty($data['slot'])) {
                throw ValidationException::withMessages(['slot' => 'Choose a hero slide position from 1 to 4.']);
            }
            if ($data['placement'] === 'hero' && DB::table('site_media')->where('placement', 'hero')->where('slot', $data['slot'])->exists()) {
                throw ValidationException::withMessages(['slot' => 'That hero slide position is already in use.']);
            }

            $file = $request->file('file');
            $disk = config('filesystems.site_media', 'public');
            $path = $file->storePublicly('site-media', $disk);
            abort_if(! $path, 500, 'The media file could not be stored.');
            $now = now();
            $id = DB::table('site_media')->insertGetId([
                'placement' => $data['placement'],
                'slot' => $data['placement'] === 'hero' ? $data['slot'] : null,
                'media_type' => str_starts_with((string) $file->getMimeType(), 'video/') ? 'video' : 'image',
                'file_path' => $path,
                'title' => $data['title'],
                'subtitle' => $data['subtitle'] ?? null,
                'description' => $data['description'] ?? null,
                'alt_text' => $data['alt_text'] ?? null,
                'cta_label' => $data['cta_label'] ?? null,
                'cta_url' => $data['cta_url'] ?? null,
                'sort_order' => $data['sort_order'] ?? 0,
                'is_active' => $data['is_active'],
                'created_at' => $now,
                'updated_at' => $now,
            ]);

            $created = DB::table('site_media')->where('id', $id)->first();
            $created->media_url = Storage::disk($disk)->url($path);
            $created->is_active = (bool) $created->is_active;

            return response()->json(['data' => $created], 201);
        });

        Route::post('/admin/site-media/{id}', function (Request $request, int $id) {
            abort_unless(User::hasAdminRole(DB::table('roles')->where('id', $request->user()->role_id)->value('name')), 403);
            $existing = DB::table('site_media')->where('id', $id)->first();
            abort_unless($existing, 404);
            $data = $request->validate([
                'placement' => ['required', Rule::in(['hero', 'card', 'banner', 'gallery'])],
                'slot' => ['nullable', 'integer', 'min:1', 'max:4'],
                'title' => ['required', 'string', 'max:255'],
                'subtitle' => ['nullable', 'string', 'max:255'],
                'description' => ['nullable', 'string', 'max:3000'],
                'alt_text' => ['nullable', 'string', 'max:500'],
                'cta_label' => ['nullable', 'string', 'max:100'],
                'cta_url' => ['nullable', 'string', 'max:1000'],
                'sort_order' => ['nullable', 'integer', 'min:0', 'max:100000'],
                'is_active' => ['required', 'boolean'],
                'file' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp,gif,mp4,webm,mov', 'max:51200'],
            ]);

            if ($data['placement'] === 'hero' && empty($data['slot'])) {
                throw ValidationException::withMessages(['slot' => 'Choose a hero slide position from 1 to 4.']);
            }
            if ($data['placement'] === 'hero' && DB::table('site_media')
                ->where('placement', 'hero')
                ->where('slot', $data['slot'])
                ->where('id', '!=', $id)
                ->exists()) {
                throw ValidationException::withMessages(['slot' => 'That hero slide position is already in use.']);
            }

            $file = $request->file('file');
            $disk = config('filesystems.site_media', 'public');
            $path = $file ? $file->storePublicly('site-media', $disk) : $existing->file_path;
            abort_if(! $path, 500, 'The media file could not be stored.');
            DB::table('site_media')->where('id', $id)->update([
                'placement' => $data['placement'],
                'slot' => $data['placement'] === 'hero' ? $data['slot'] : null,
                'media_type' => $file
                    ? (str_starts_with((string) $file->getMimeType(), 'video/') ? 'video' : 'image')
                    : $existing->media_type,
                'file_path' => $path,
                'title' => $data['title'],
                'subtitle' => $data['subtitle'] ?? null,
                'description' => $data['description'] ?? null,
                'alt_text' => $data['alt_text'] ?? null,
                'cta_label' => $data['cta_label'] ?? null,
                'cta_url' => $data['cta_url'] ?? null,
                'sort_order' => $data['sort_order'] ?? 0,
                'is_active' => $data['is_active'],
                'updated_at' => now(),
            ]);
            if ($file && $existing->file_path !== $path) {
                Storage::disk($disk)->delete($existing->file_path);
            }

            $updated = DB::table('site_media')->where('id', $id)->first();
            $updated->media_url = Storage::disk($disk)->url($updated->file_path);
            $updated->is_active = (bool) $updated->is_active;

            return response()->json(['data' => $updated]);
        });

        Route::delete('/admin/site-media/{id}', function (Request $request, int $id) {
            abort_unless(User::hasAdminRole(DB::table('roles')->where('id', $request->user()->role_id)->value('name')), 403);
            $media = DB::table('site_media')->where('id', $id)->first();
            abort_unless($media, 404);
            DB::table('site_media')->where('id', $id)->delete();
            Storage::disk(config('filesystems.site_media', 'public'))->delete($media->file_path);

            return response()->json(['message' => 'Media item deleted.']);
        });

        Route::get('/admin/customers', function (Request $request) {
            abort_unless(User::hasAdminRole(DB::table('roles')->where('id', $request->user()->role_id)->value('name')), 403);
            $customerRoleIds = DB::table('roles')->where('name', 'customer')->pluck('id');
            $customers = DB::table('users')
                ->leftJoin('customers', 'customers.user_id', '=', 'users.id')
                ->whereIn('users.role_id', $customerRoleIds)
                ->select(
                    'users.id',
                    'users.name',
                    'users.email',
                    'users.phone',
                    'users.created_at',
                    'customers.address',
                )
                ->orderByDesc('users.id')
                ->paginate(20);

            return response()->json(['data' => $customers]);
        });

        Route::get('/admin/inventory', function (Request $request) {
            abort_unless(User::hasAdminRole(DB::table('roles')->where('id', $request->user()->role_id)->value('name')), 403);
            $products = DB::table('products')
                ->leftJoin('inventory', 'inventory.product_id', '=', 'products.id')
                ->select(
                    'products.id',
                    'products.name',
                    'products.sku',
                    'products.price',
                    'products.stock',
                    'products.minimum_stock',
                    'products.active',
                    'products.updated_at',
                    'inventory.available as inventory_quantity',
                )
                ->orderBy('products.name')
                ->paginate(20);

            return response()->json(['data' => $products]);
        });

        Route::get('/admin/technicians', function (Request $request) {
            abort_unless(User::hasAdminRole(DB::table('roles')->where('id', $request->user()->role_id)->value('name')), 403);
            $technicians = DB::table('technicians')
                ->leftJoin('users', 'users.id', '=', 'technicians.user_id')
                ->select(
                    'technicians.id',
                    'technicians.full_name',
                    'technicians.active',
                    'technicians.created_at',
                    'users.email',
                    'technicians.phone',
                )
                ->orderBy('technicians.id')
                ->paginate(20);

            return response()->json(['data' => $technicians]);
        });

        Route::get('/bookings', function (Request $request) {
            $user = $request->user();
            $role = DB::table('roles')->where('id', $user->role_id)->value('name');
            $query = DB::table('appointments');
            if ($role === 'customer') {
                $query->where('phone', $user->phone);
            } elseif ($role === 'technician') {
                $technicianId = DB::table('technicians')->where('user_id', $user->id)->value('id');
                $query->where('technician_id', $technicianId);
            }

            return response()->json(['data' => $query->orderByDesc('id')->paginate(20)]);
        });

        Route::get('/orders', fn () => response()->json([
            'data' => DB::table('orders')->orderByDesc('id')->paginate(20),
        ]));

        Route::put('/admin/orders/{id}/status', function (Request $request, int $id) {
            abort_unless(User::hasAdminRole(DB::table('roles')->where('id', $request->user()->role_id)->value('name')), 403);
            $data = $request->validate([
                'status' => ['required', Rule::in(['placed', 'confirmed', 'processing', 'packed', 'shipped', 'out_for_delivery', 'delivered', 'cancelled', 'returned', 'refunded'])],
                'notes' => ['nullable', 'string', 'max:3000'],
            ]);
            abort_unless(DB::table('orders')->where('id', $id)->exists(), 404);
            DB::transaction(function () use ($data, $request, $id) {
                DB::table('orders')->where('id', $id)->update(['status' => $data['status'], 'updated_at' => now()]);
                DB::table('order_status_histories')->insert([
                    'order_id' => $id,
                    'status' => $data['status'],
                    'notes' => $data['notes'] ?? null,
                    'user_id' => $request->user()->id,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
                $order = DB::table('orders')->where('id', $id)->first();
                if ($order->customer_id) {
                    $userId = DB::table('customers')->where('id', $order->customer_id)->value('user_id');
                    if ($userId) {
                        DB::table('notifications')->insert([
                            'user_id' => $userId,
                            'type' => 'order_'.str_replace('_', '-', $data['status']),
                            'message' => 'Order '.$order->reference.' status updated to '.str_replace('_', ' ', $data['status']).'.',
                            'read' => false,
                            'created_at' => now(),
                            'updated_at' => now(),
                        ]);
                    }
                }
            });

            return response()->json(['data' => DB::table('orders')->where('id', $id)->first()]);
        });

        Route::post('/admin/orders/{id}/payment', function (Request $request, int $id) {
            abort_unless(User::hasAdminRole(DB::table('roles')->where('id', $request->user()->role_id)->value('name')), 403);
            $data = $request->validate([
                'action' => ['required', Rule::in(['verify', 'reject'])],
                'amount' => ['nullable', 'numeric', 'min:0'],
                'reference' => ['nullable', 'string', 'max:255'],
            ]);
            $order = DB::table('orders')->where('id', $id)->lockForUpdate()->first();
            abort_unless($order, 404);
            if ($data['action'] === 'reject') {
                DB::table('orders')->where('id', $id)->update(['payment_status' => 'unpaid', 'updated_at' => now()]);
                $notificationType = 'payment_rejected';
            } else {
                $amountCents = (int) round(((float) ($data['amount'] ?? $order->total)) * 100);
                $totalCents = (int) round(((float) $order->total) * 100);
                $paidCents = min($totalCents, (int) round(((float) $order->paid_amount) * 100) + $amountCents);
                $paymentStatus = $paidCents >= $totalCents ? 'paid' : 'partially_paid';
                DB::table('orders')->where('id', $id)->update([
                    'paid_amount' => number_format($paidCents / 100, 2, '.', ''),
                    'payment_status' => $paymentStatus,
                    'updated_at' => now(),
                ]);
                DB::table('payments')->insert([
                    'order_id' => $id,
                    'amount' => number_format($amountCents / 100, 2, '.', ''),
                    'method' => $order->payment_method ?: 'Manual Payment',
                    'status' => 'verified',
                    'reference' => $data['reference'] ?? null,
                    'direction' => 'in',
                    'currency' => $order->currency ?: 'PKR',
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
                DB::table('financial_transactions')->insert([
                    'reference' => 'TXN-'.strtoupper(Str::random(10)),
                    'direction' => 'in',
                    'type' => 'order_payment',
                    'amount' => number_format($amountCents / 100, 2, '.', ''),
                    'currency' => $order->currency ?: 'PKR',
                    'exchange_rate' => $order->exchange_rate ?: 1,
                    'payment_method' => $order->payment_method ?: 'Manual Payment',
                    'payment_reference' => $data['reference'] ?? null,
                    'order_id' => $id,
                    'customer_id' => $order->customer_id,
                    'created_by' => $request->user()->id,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
                $notificationType = 'payment_verified';
            }
            if ($order->customer_id) {
                $userId = DB::table('customers')->where('id', $order->customer_id)->value('user_id');
                if ($userId) {
                    DB::table('notifications')->insert([
                        'user_id' => $userId,
                        'type' => $notificationType,
                        'message' => 'Payment for order '.$order->reference.' was '.($data['action'] === 'verify' ? 'verified' : 'rejected').'.',
                        'read' => false,
                        'created_at' => now(),
                        'updated_at' => now(),
                    ]);
                }
            }

            return response()->json(['data' => DB::table('orders')->where('id', $id)->first()]);
        });

        Route::put('/admin/bookings/{id}', function (Request $request, int $id) {
            abort_unless(User::hasAdminRole(DB::table('roles')->where('id', $request->user()->role_id)->value('name')), 403);
            $data = $request->validate([
                'status' => ['required', Rule::in([
                    'pending', 'confirmed', 'technician_assigned', 'inspection', 'in_progress',
                    'waiting_for_parts', 'ready_for_delivery', 'completed', 'cancelled',
                ])],
                'technician_id' => ['nullable', 'integer', 'exists:technicians,id'],
                'inspection_notes' => ['nullable', 'string', 'max:5000'],
                'quotation_amount' => ['nullable', 'numeric', 'min:0'],
                'estimated_completion_at' => ['nullable', 'date'],
            ]);
            $appointment = DB::table('appointments')->where('id', $id)->first();
            abort_unless($appointment, 404);
            if (! empty($data['technician_id'])) {
                $conflict = DB::table('appointments')
                    ->where('technician_id', $data['technician_id'])
                    ->where('preferred_date', $appointment->preferred_date)
                    ->where('preferred_time', $appointment->preferred_time)
                    ->where('id', '!=', $id)
                    ->whereNotIn('status', ['cancelled', 'completed'])
                    ->exists();
                if ($conflict) {
                    throw ValidationException::withMessages(['technician_id' => 'This technician is already assigned for the selected slot.']);
                }
            }
            DB::table('appointments')->where('id', $id)->update([...$data, 'updated_at' => now()]);
            DB::table('appointment_status_histories')->insert([
                'appointment_id' => $id,
                'status' => $data['status'],
                'notes' => $data['inspection_notes'] ?? null,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            return response()->json(['data' => DB::table('appointments')->where('id', $id)->first()]);
        });

        Route::post('/technician/jobs/{id}/status', function (Request $request, int $id) {
            $role = DB::table('roles')->where('id', $request->user()->role_id)->value('name');
            abort_unless($role === 'technician', 403);
            $technicianId = DB::table('technicians')->where('user_id', $request->user()->id)->value('id');
            abort_unless($technicianId && DB::table('appointments')->where('id', $id)->where('technician_id', $technicianId)->exists(), 403);
            $data = $request->validate([
                'status' => ['required', Rule::in(['inspection', 'in_progress', 'waiting_for_parts', 'ready_for_delivery', 'completed'])],
                'inspection_notes' => ['nullable', 'string', 'max:5000'],
            ]);
            if ($data['status'] === 'completed' && empty(trim((string) ($data['inspection_notes'] ?? '')))) {
                throw ValidationException::withMessages(['inspection_notes' => 'Completion notes are required.']);
            }
            DB::table('appointments')->where('id', $id)->update([...$data, 'updated_at' => now()]);
            DB::table('appointment_status_histories')->insert([
                'appointment_id' => $id,
                'status' => $data['status'],
                'notes' => $data['inspection_notes'] ?? null,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            return response()->json(['data' => DB::table('appointments')->where('id', $id)->first()]);
        });
    });
});
