// A small job board: a JSON API and one page. Run with `npm start`.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
// code change - Convert the saved data URL to a filesystem path.
import { fileURLToPath, pathToFileURL } from "node:url";
import { loadJobs, searchJobs } from "./lib/jobs.js";

// new addition - Import persistent saved job storage.
import { createSavedStore } from "./lib/saved.js";

const PORT = Number(process.env.PORT ?? 3000);

function sendJson(res, status, body) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

// code change - Allow tests to supply an isolated saved data file.
export function createApp({ savedPath = fileURLToPath(new URL("./saved.json", import.meta.url)) } = {}) {
// new addition - Create one storage queue for this server.
  const saved = createSavedStore(savedPath);
  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://localhost");
// new addition - Return job details for the saved IDs.
      if (url.pathname === "/api/saved" && req.method === "GET") {
        const ids = new Set(await saved.list());
        return sendJson(res, 200, (await loadJobs()).filter(job => ids.has(job.id)));
      }
// new addition - Validate the request and save a known job without duplicates.
      if (url.pathname === "/api/saved" && req.method === "POST") {
        let raw = "";
        for await (const chunk of req) {
          raw += chunk;
          if (Buffer.byteLength(raw) > 4096) return sendJson(res, 413, { error: "Request too large" });
        }
        let body;
        try { body = JSON.parse(raw); }
        catch { return sendJson(res, 400, { error: "Expected valid JSON" }); }
        if (typeof body?.jobId !== "string" || !body.jobId.trim()) {
          return sendJson(res, 400, { error: "jobId must be a non-empty string" });
        }
        const job = (await loadJobs()).find(job => job.id === body.jobId);
        if (!job) return sendJson(res, 404, { error: "Unknown job id" });
        await saved.change(job.id, true);
        return sendJson(res, 200, job);
      }
// new addition - Remove a known job from the saved list.
      if (url.pathname.startsWith("/api/saved/") && req.method === "DELETE") {
        const id = url.pathname.slice("/api/saved/".length);
        if (!(await loadJobs()).some(job => job.id === id)) return sendJson(res, 404, { error: "Unknown job id" });
        await saved.change(id, false);
        res.writeHead(204);
        return res.end();
      }
      if (req.method === "GET" && url.pathname === "/api/jobs") {
        const jobs = await loadJobs();
        return sendJson(res, 200, searchJobs(jobs, url.searchParams.get("q")));
      }
      if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/app.js")) {
        const file = url.pathname === "/" ? "index.html" : "app.js";
        const type = file.endsWith(".html") ? "text/html" : "text/javascript";
        const body = await readFile(new URL(`./public/${file}`, import.meta.url));
        res.writeHead(200, { "content-type": `${type}; charset=utf-8` });
        return res.end(body);
      }
      sendJson(res, 404, { error: "Not found" });
    } catch (err) {
      console.error(err);
      sendJson(res, 500, { error: "Something went wrong" });
    }
  });
}

// Started directly (npm start), not imported by a test.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  createApp().listen(PORT, () => console.log(`Job board on http://localhost:${PORT}`));
}

