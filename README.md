<div align="center">
  <img src="qcut/apps/web/public/logo.png" alt="Offcut logo" width="112" />
  <h1>Offcut</h1>
  <p><strong>Free, open-source desktop video editing that works offline.</strong></p>
  <p>
    <a href="qcut/LICENSE"><img src="https://img.shields.io/badge/license-MIT-18b8b8" alt="MIT license" /></a>
  </p>
</div>

## About

- Free to use.
- Works offline. Editing, project storage and export run on your computer.
- No account and no sign-in.
- You can connect it to your own Claude or ChatGPT app with the **Connect AI** button in the editor's top bar. The assistant app is separate from this editor and has its own terms and network use.

Offcut is based on the open-source [QCut](https://github.com/Quriosity-agent/qcut) project. It installs next to QCut and keeps its own settings and projects.

## Download

1. Open the [latest release](https://github.com/JorgeN0/Video-Editor/releases/latest) and download `Offcut-Setup-….exe` (Windows, 64-bit).
2. Run it. The installer is not signed yet, so Windows may show "Windows protected your PC". Choose **More info**, then **Run anyway**.

There is no Mac or Linux download yet. On those, [build from source](#build-from-source).

## Product Tour

The pictures below were made with QCut, the project this one is based on, so some of them show its name.

### Text animation

Build typewriter entrances, wave loops, rotating exits, and other editable text motion directly in the timeline.

<!-- showcase:text-animations:start -->
<img src="qcut/docs/assets/readme/qcut-text-animations.gif" alt="Offcut text animations: typewriter entrance, wave loop, and animated outro recorded live in the editor" width="100%" />

<!-- showcase:text-animations:end -->

<!-- showcase:stickers:start -->
<!-- Reserved for the sticker-animation showcase. Swap content between these
     markers with the readme-showcase skill; keep everything outside intact. -->
<!-- showcase:stickers:end -->

### Multitrack editing

Arrange video, audio, text, captions, stickers, and effects on a professional timeline with live preview and precise clip controls.

<img src="qcut/docs/assets/readme/qcut-editor-timeline.png" alt="Offcut multitrack editor with live preview and text library" width="100%" />

<table width="100%">
  <tr>
    <td width="50%" valign="top">
      <h3>Media workspace</h3>
      <p>Organize video, audio, images, and reusable assets in one searchable workspace.</p>
      <img src="qcut/docs/assets/readme/qcut-media-library.png" alt="Offcut media library with video and audio assets" width="100%" />
    </td>
    <td width="50%" valign="top">
      <h3>Filter library</h3>
      <p>Preview looks across portrait, landscape, cinematic, vintage, and stylized collections.</p>
      <img src="qcut/docs/assets/readme/qcut-filter-library.png" alt="Offcut filter library and video preview" width="100%" />
    </td>
  </tr>
</table>

## Highlights

| Area | Capabilities |
| --- | --- |
| Editing | Multitrack timeline, trim and split, text and text animations, captions, stickers, filters, transitions, masks, speed controls, portrait retouching, project covers, live preview |
| Media | Media workspace, project organization, Jianying Professional draft import, local filter, effect, text and sticker labs |
| Desktop | Windows, macOS and Linux builds with native file access and bundled FFmpeg processing |

## Build From Source

### Requirements

- [Bun](https://bun.sh/) 1.3.10 (pinned in `qcut/package.json`)
- Node.js 20.19+ or 22.12+ (required by Vite 7)
- Git

### Run the desktop app

```bash
cd qcut              # from the repository root
bun install
bun run build       # builds the web app and the Electron main process into dist/
bun run electron    # starts the built app
```

For development with hot reload, run the Vite dev server and Electron in two terminals:

```bash
bun run --cwd apps/web dev  # terminal 1: Vite dev server on http://localhost:5173
bun run electron:dev        # terminal 2: Electron in development mode
```

`electron:dev` loads the dev server and the compiled main process, so run `bun run build` once first and rerun `bun run build:electron` after changing files under `electron/`.

### Create distribution packages

```bash
bun run dist:win      # Windows installer
bun run dist:mac      # macOS DMG, run on macOS
bun run dist:linux    # Linux AppImage and deb
```

## Documentation

| Topic | Link |
| --- | --- |
| Build commands | [qcut/docs/technical/guides/build-commands.md](qcut/docs/technical/guides/build-commands.md) |
| Project structure | [qcut/docs/technical/architecture/source-code-structure.md](qcut/docs/technical/architecture/source-code-structure.md) |
| Media panels | [qcut/docs/technical/media-panel-reference.md](qcut/docs/technical/media-panel-reference.md) |
| Testing | [qcut/docs/technical/testing/](qcut/docs/technical/testing/) |

## Technology

- **Application:** Electron, TypeScript, React, Vite, and TanStack Router
- **Media:** Native and WebAssembly FFmpeg pipelines
- **UI:** Tailwind CSS and Radix UI
- **Repository:** Bun and Turborepo monorepo

## Contributing

Build from source, create a focused branch and include tests for behavioral changes.

## License

Offcut is available under the [MIT License](qcut/LICENSE). It is built on QCut, whose copyright notice is kept in that file.
