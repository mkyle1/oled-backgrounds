# oled-backgrounds

Wallpaper Engine web wallpapers, one folder each. See `README.md` for the build script and each folder's own `CLAUDE.md` for its design rules.

## Always install after a change (user's standing instruction)
After every change to a wallpaper, run the install command yourself, without asking and without leaving it to the user:

```
node build-wallpaper.js <folder> --install
```

- Run it from the repo root, once the change is finished and checked, for each wallpaper folder you changed.
- If `build-wallpaper.js` itself changed, leave out the folder name to install all of them.
- Changes that don't affect an installed wallpaper (only `*.md`, `site/`, `references/`) don't need it.
- Tell the user whether it worked; if it failed, show the error.
