---
name: psp-media-manager
description: On Linux (Debian), install owned PSP games/homebrew/music on a verified PSP Memory Stick or USB drive, back up saves, then unmount and eject safely.
---

# PSP media manager (Linux)

The desktop mounts the drive at `/media/$USER/<label>` (name may be just `disk`; it can disappear and return when replugged). Find it with `lsblk -o NAME,LABEL,SIZE,FSTYPE,MOUNTPOINT,TRAN`. Never use Windows drive letters.

1. Identify the drive: USB, vfat/FAT32, has `MEMSTICK.IND` and a `PSP` folder (usually `ISO`/`SEPLUGINS` too). Do not write if identity is uncertain; never format/empty without an explicit request.
2. Check `df -h` with margin (cards are often ~99% full) and the file limit **4,294,967,295 bytes**. Compression may not fit. Split only if the loader supports it. Use only the user's owned dumps or selected homebrew.
3. Download into a new empty dir in the scratchpad, never onto the drive. `unzip -l` first and reject paths that escape the folder. Install to `PSP/GAME/<App>/` exactly as the app's README says. Do NOT move it into `CAT_*` category folders (ARK sorting) unless the README allows it: PSPMAN moved to `CAT_Media` failed to load its assets and created no library cache (error 0x80010002), so it saw 0 songs (suspected path lock; moved back, retest on the PSP pending). Other places: `.iso/.cso` → `ISO/`; saves → `PSP/SAVEDATA/`; music → `MUSIC/` or `PSP/MUSIC/`. Never put raw PS1 ISOs in `ISO/`. Keep names simple and folders shallow.
4. "Put music in the player" usually needs no copy: look in `MUSIC/` and `PSP/MUSIC/` first, because players scan those. Check files with `ffprobe` against the player's limits before claiming they work (PSPMAN: FLAC stereo 16-bit/44.1 kHz; MP3 CBR/VBR).
5. Preserve existing games/saves/plugins. If the destination exists, back it up first (`~/PSP-Backups/YYYYMMDD-HHmm/`). Do not edit ARK-4/ARK-5 or `SEPLUGINS` except the requested change; show before/after. Cleanup: list sized candidates, delete only selected items.
6. Verify with `diff -r` source vs destination (or the app's own `SHA256SUMS.txt`), list destination and free space. Then `sync`, `udisksctl unmount -b /dev/sdX1`, `udisksctl power-off -b /dev/sdX` before unplugging. Report drive, files, backup path and gaps in Thai. Copy success does not prove it runs; homebrew needs custom firmware (ARK-4/ARK-5, PRO, ME) and was untested on the real PSP unless the user says so.

Known app: PSPMAN music player (alpha) — `https://www.obsoletesony.com/downloads/PSPMAN-v0.1.0-alpha.8.zip`, zip root is `PSP/GAME/PSPMAN/`; PSP-2000/3000/Go/Street, 1000 experimental; writes `/PSPMAN-HW-DIAG.log` on the card.
