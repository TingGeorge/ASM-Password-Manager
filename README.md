# Password Manager

A full-stack password manager with a web UI, encrypted vault, and an **x86 MASM** backend that generates passwords in assembly.

## Demo

[![Password Manager demo](https://img.youtube.com/vi/QsvgnjJlPZY/maxresdefault.jpg)](https://youtu.be/QsvgnjJlPZY)

Click the thumbnail to watch on YouTube.

## Features

- **Encrypted vault** — master password with PBKDF2 key derivation and AES-256-GCM storage
- **Password entries** — save username, password, URL, notes, and category
- **ASM password generator** — configurable length and character sets, powered by `password_backend.asm`
- **Search & filter** — find entries by text or category (General, Work, Personal, Finance)
- **Bilingual UI** — English and Traditional Chinese (繁中)

## Tech Stack


| Layer               | Technology                                       |
| ------------------- | ------------------------------------------------ |
| Frontend            | HTML, CSS, vanilla JavaScript                    |
| Server              | Node.js (`http`), bcrypt                         |
| Password generation | x86 MASM + Irvine32 (`asm/password_backend.asm`) |
| Storage             | JSON files in `Database/`                        |


## Quick Start

### Prerequisites

- [Node.js](https://nodejs.org/) 18+
- Windows with [Visual Studio Build Tools](https://visualstudio.microsoft.com/downloads/) (C++ / MASM) and [Irvine32](https://www.kipirvine.com/asm/) installed at `C:\Irvine` (for building the ASM backend)

### 1. Install dependencies

```bash
npm install
```

### 2. Build the ASM backend

From the project root:

```bash
build.bat asm\password_backend
```

This produces `asm/password_backend.exe`, which the Node server spawns for password generation.

### 3. Start the server

```bash
npm start
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

On first launch, create a master password to set up the vault. After unlocking, you can add entries, search, and generate passwords.

## Project Structure

```
Final_Project/
├── index.html          # Web UI
├── css/                # Styles
├── js/                 # Frontend logic & API client
├── server/server.js    # HTTP API, vault crypto, ASM bridge
├── asm/
│   └── password_backend.asm   # MASM password generator
├── Database/           # Local JSON storage (created at runtime)
├── build.bat           # Assemble & link ASM sources
└── package.json
```

## ASM Backend Protocol

The Node server talks to `password_backend.exe` over stdin/stdout:


| Command                                        | Response        |
| ---------------------------------------------- | --------------- |
| `PING`                                         | `OK READY`      |
| `GEN <len> <upper> <lower> <digits> <symbols>` | `OK <password>` |
| `EXIT`                                         | `OK BYE`        |


Flags are `0` or `1`. At least one character set must be enabled.

