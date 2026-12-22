# Character bake

These scripts turn CC0 MakeHuman source files into the ten characters in `models/`.
The game only needs `models/`. Run the bake again only to change a character.

```
PLAYWRIGHT=/path/to/node_modules/playwright STEP=mesh node cast.mjs <assets> [names]
PLAYWRIGHT=/path/to/node_modules/playwright STEP=paint node cast.mjs <assets> [names]
```

`mesh` writes the geometry and `paint` writes the textures. `<assets>` is a folder holding the
unpacked source files. `people.mjs` describes each character.

Sources: MakeHuman base mesh, targets and rig, commit a8bc2d54ff0ac92e78ff71431b1023eda42bf482, CC0.
Suits by MRT, CC0.
