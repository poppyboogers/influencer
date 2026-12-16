import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import { listCharacters } from './scripts/characters.mjs';

/**
 * Lets the model viewer save joint positions: POST /api/joints/<id> with { name: [x, y, z] | null }
 * merges them into characters/<id>/<id>.joints.json (null removes an edit) and rebuilds the rigged model.
 */
function jointEditor(): Plugin {
  return {
    name: 'joint-editor',
    configureServer(server) {
      server.middlewares.use('/api/joints', (req, res) => {
        const id = (req.url ?? '').replace(/^\//, '').split('?')[0];
        const reply = (status: number, body: unknown) => {
          res.statusCode = status;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(body));
        };
        if (req.method !== 'POST' || !/^[\w-]+(\.[\w-]+)*$/.test(id) || !fs.existsSync(`characters/${id}/${id}.rig.json`)) return reply(400, { ok: false, log: 'Unknown character' });
        let text = '';
        req.on('data', (chunk) => (text += chunk));
        req.on('end', () => {
          try {
            const file = `characters/${id}/${id}.joints.json`;
            const joints = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
            for (const [name, pos] of Object.entries(JSON.parse(text) as Record<string, number[] | null>)) {
              if (pos === null) delete joints[name];
              else if (Array.isArray(pos) && pos.length === 3 && pos.every(Number.isFinite)) joints[name] = pos.map((v) => +v.toFixed(4));
            }
            fs.writeFileSync(file, JSON.stringify(joints, null, 2));
            execFile(process.execPath, ['scripts/rig-character.mjs', id], (error, stdout, stderr) => {
              reply(error ? 500 : 200, { ok: !error, log: stdout + stderr });
            });
          } catch (err) {
            reply(400, { ok: false, log: String(err) });
          }
        });
      });
    },
  };
}

/**
 * Dev server only: answers characters/characters.json with the characters found in the folder
 * (the hosted site gets a real file from `npm run package`), and reloads the app when a
 * character's face tuning file is saved.
 */
function characterList(): Plugin {
  return {
    name: 'character-list',
    configureServer(server) {
      server.middlewares.use('/characters/characters.json', (_req, res) => {
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Cache-Control', 'no-cache');
        res.end(JSON.stringify(listCharacters('characters')));
      });
      server.watcher.on('change', (file) => {
        if (file.endsWith('.face.json')) server.ws.send({ type: 'full-reload' });
      });
    },
  };
}

/**
 * The pose editor's save/load store (dev server only): named poses for a character, in
 * characters/<id>/<id>.poses.json. Each entry is { title, role, boneOverrides, camera? }.
 *   GET    /api/poses/<id>            the whole file ({} if there is none yet)
 *   POST   /api/poses/<id>            body { name, ...entry } merges that one named pose in
 *   DELETE /api/poses/<id>/<name>     removes that one named pose
 */
function poseStore(): Plugin {
  const fileFor = (id: string) => `characters/${id}/${id}.poses.json`;
  return {
    name: 'pose-store',
    configureServer(server) {
      server.middlewares.use('/api/poses', (req, res) => {
        const parts = (req.url ?? '').replace(/^\//, '').split('?')[0].split('/');
        const [id, name] = parts;
        const reply = (status: number, body: unknown) => {
          res.statusCode = status;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(body));
        };
        if (!id || !/^[\w-]+$/.test(id)) return reply(400, { ok: false, log: 'Unknown character' });
        const file = fileFor(id);
        const load = () => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {});
        if (req.method === 'GET') return reply(200, load());
        if (req.method === 'DELETE' && name) {
          const poses = load();
          delete poses[name];
          fs.mkdirSync(path.dirname(file), { recursive: true });
          fs.writeFileSync(file, JSON.stringify(poses, null, 2));
          return reply(200, { ok: true });
        }
        if (req.method === 'POST') {
          let text = '';
          req.on('data', (chunk) => (text += chunk));
          req.on('end', () => {
            try {
              const body = JSON.parse(text) as { name: string } & Record<string, unknown>;
              if (!body.name || !/^[\w -]+$/.test(body.name)) return reply(400, { ok: false, log: 'Bad pose name' });
              const poses = load();
              const { name: poseName, ...entry } = body;
              poses[poseName] = entry;
              fs.mkdirSync(path.dirname(file), { recursive: true });
              fs.writeFileSync(file, JSON.stringify(poses, null, 2));
              reply(200, { ok: true });
            } catch (err) {
              reply(400, { ok: false, log: String(err) });
            }
          });
          return;
        }
        reply(405, { ok: false, log: 'Unsupported method' });
      });
    },
  };
}

/**
 * Lets the running app report what it measures while someone tests it (dev server only):
 * POST /api/debuglog appends the text sent to mocap-debug.log in the system temp folder.
 */
function debugLog(): Plugin {
  const file = path.join(os.tmpdir(), 'mocap-debug.log');
  return {
    name: 'debug-log',
    configureServer(server) {
      server.middlewares.use('/api/debuglog', (req, res) => {
        let body = '';
        req.on('data', (chunk) => (body += chunk));
        req.on('end', () => {
          fs.appendFileSync(file, body.endsWith('\n') ? body : body + '\n');
          res.end('ok');
        });
      });
    },
  };
}

export default defineConfig({
  plugins: [jointEditor(), characterList(), debugLog(), poseStore()],
  server: {
    // Always this port, and no other: if it is taken, the server is already running.
    port: 5183,
    strictPort: true,
    watch: {
      // The Python environment and model cache live in tools/. Watching them is slow and,
      // on Windows, locks directories while they are being installed.
      ignored: ['**/tools/**', '**/dist/**', '**/site/**'],
    },
  },
});
