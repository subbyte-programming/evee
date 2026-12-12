# EVEE Admin CardFolder Implementation

## Component

- Exact component source: `frontend/src/components/ui/card-folder.tsx`
- Utilities:
  - `frontend/src/components/ui/card-folder-utils/digit-swap.tsx`
  - `frontend/src/components/ui/card-folder-utils/ease.ts`
- Shared alias utility: `frontend/src/lib/utils.ts`

## Integration

The real `CardFolder` is prominent in `/dashboard` Overview.

It uses:

- EVEE Admin title
- Fictional membership identifier
- Non-sensitive validity and code labels
- Controlled `open` state
- Controlled `detailsVisible` state
- Working three-dot action menu
- Profile, activity and user navigation actions

## Preserved behavior

- Original 1029/592 landscape aspect ratio
- Original front/back folder geometry
- Original SVG sleeve paths
- Card lift and folder compression animation
- Privacy reveal/hide animation
- Three-dot action control
- Reduced-motion support
- Keyboard and accessible button semantics

## Verification

- Frontend lint: PASS
- Frontend tests: PASS
- Frontend build: PASS
- Browser open/close: PASS
- Privacy toggle: PASS
- Action menu: PASS
- 375px: PASS — no horizontal overflow
- 390px: PASS — no horizontal overflow
- 768px: PASS — no horizontal overflow
- 1024px: PASS — no horizontal overflow
- 1440px: PASS — no horizontal overflow

## Git and deployment

- GitHub branch: `fix/production-api-stability`
- Commit: `f48ecebbcb0888162a2377563017f5cc9e029978`
- Push: PASS
- Vercel live URL: HTTP 200
- Railway health URL: HTTP 200
- Production `main` deployment: BLOCKED — remote `main` remains at `654b7fe`; merging and production deployment require owner GitHub/deployment control-plane access
