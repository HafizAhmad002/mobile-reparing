# Picture inventory and licensing

Checked on 8 December 2026 by looking at every file and its embedded data. "Origin not recorded"
means nothing in the project says where the file came from; it is **not** proof that the use is
allowed. The owner should confirm each such group before the site goes live.

## Summary

| Folder (`frontend/public/images`) | Used on | Origin | Status |
|---|---|---|---|
| `prices/` (13 files) | Prices | Unsplash, listed in `prices/CREDITS.md` | Licence recorded |
| `home/hero-repair.webp` | Home, social preview | Cropped from `prices/hero.jpg` (Clint Bustrillos, Unsplash) | Licence recorded |
| `services/` (8 files) | Services | Not recorded. Appear AI-generated | Confirm or replace |
| `accessories/*.webp` (12 files) | Shop | Not recorded. Same look as `services/`, appear AI-generated | Replace with photos of the real stock |
| `accessories/hero-desk.jpg` | Shop heading | Not recorded. Appears generated or edited; the plug is not a UK plug | Replace |
| `about/ali.jpg` | About | A personal photo, presumably supplied by the owner | Confirm the person agrees to it being published |
| `phones/` (88 files) | Booking and price pickers | Not recorded. Look like manufacturer product pictures | Rights not confirmed |
| `home/phones.jpg` | Home, device finder | Not recorded. Manufacturer product pictures | Rights not confirmed |
| `blog/` (5 files) | Blog | Not recorded. Manufacturer press pictures (Google, Vivo, Leica, Apple and others) | Rights not confirmed |
| `brands/` (23 logos) | Brand tiles | Brand logos, which are trademarks | Use only to say which devices are repaired; do not suggest approval by the brand |
| `login.jpg`, `hero/iphone.png` (401 kB) | Not used anywhere | Manufacturer product pictures | Safe to delete; they are still copied to the live site |

## Notes

- `services/software-data.webp` has unreadable, made-up lettering on both screens, which is typical of
  generated pictures. A visitor can notice this. It should be the first one replaced.
- None of the generated-looking pictures shows a face, and none is presented as a member of staff.
- Do not describe any of the generated or stock pictures as "our work".
- Best replacement: real photos of your own repairs, tools and accessories. Save them as WebP,
  about 1200 px wide, under 150 kB.
- No file was deleted during this check.

## Performance handling

- The home page picture is WebP (68 kB) with set width and height, so the page does not jump.
- The eight service pictures were re-saved at 800 × 800 (907 kB in total, now 294 kB). The earlier
  versions are in git.
- Pictures further down a page load only when scrolled to.
