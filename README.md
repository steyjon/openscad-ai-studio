# OpenSCAD AI Studio

An AI-powered OpenSCAD editor that generates parametric 3D CAD models from natural language prompts.

## Features

- **AI Assistant** - Describe what you want to create and get OpenSCAD code generated automatically
- **Auto-fix Errors** - AI attempts to fix code errors automatically (up to 3 retries)
- **Live Preview** - Press F5 for preview, F6 for full render
- **Syntax Highlighting** - Full OpenSCAD language support with autocomplete
- **Standard Libraries** - Ships with BOSL2, MCAD, and many other popular libraries
- **Export Options** - Export to STL, 3MF, and other formats

## Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Build Libraries

```bash
npm run build:libs
```

### 3. Set Up AI (Gemini API)

Create a `.env.local` file in the project root:

```
GEMINI_API_KEY=your_api_key_here
```

Get your API key from: https://aistudio.google.com/app/apikey

### 4. Start Development Server

```bash
npm run start
```

Open http://localhost:4000 in your browser.

## Keyboard Shortcuts

| Key | Action |
|-----|--------|
| F5 | Preview |
| F6 | Full Render |
| F7 | Export |
| Ctrl+S | Save (disabled) |
| Ctrl+Shift+S | Download project |

## Build Commands

| Command | Description |
|---------|-------------|
| `npm run start` | Start development server |
| `npm run build` | Build for production |
| `npm run build:libs` | Download WASM and build libraries |
| `npm run build:libs:clean` | Clean all build artifacts |
| `npm run build:all` | Build everything |

## Technology Stack

- [OpenSCAD WASM](https://github.com/DSchroer/openscad-wasm) - WebAssembly build of OpenSCAD
- [Monaco Editor](https://microsoft.github.io/monaco-editor/) - VS Code-based editor
- [Google Gemini](https://ai.google.dev/) - AI code generation
- [model-viewer](https://modelviewer.dev/) - 3D model rendering
- [PrimeReact](https://primereact.org/) - UI components

## Acknowledgments

This project is built on top of the excellent [OpenSCAD Playground](https://github.com/openscad/openscad-playground) by [@ochafik](https://github.com/ochafik) and the OpenSCAD community. A huge thank you for creating the foundation that made this AI-powered version possible!

## License

See [LICENSE.md](./LICENSE.md) for details.

This project is based on OpenSCAD and uses various open-source libraries with their respective licenses.
