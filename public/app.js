const list = document.getElementById("jobs");
// new addition - Find the saved jobs list.
const savedList = document.getElementById("saved");
const search = document.getElementById("search");
// new addition - Track feedback, loaded jobs, search order and pending changes.
const status = document.getElementById("status");
let jobs = [], saved = [], version = 0, busy = false;
// new addition - Share JSON response handling and display API errors.
async function request(url, options) {
  const response = await fetch(url, options);
  if (response.status === 204) return;
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || "Request failed");
  return body;
}
// code change - Render either job list with empty states and action buttons.
function render(target, items, isSaved) {
  target.replaceChildren();
  if (!items.length) {
    const li = document.createElement("li");
    li.textContent = isSaved ? "No saved jobs yet." : "No jobs found.";
    target.append(li);
  }
  for (const job of items) {
    const li = document.createElement("li");
    li.textContent = `${job.title} at ${job.company}, ${job.location}. Rs ${job.stipend.toLocaleString("en-IN")} a month. `;
// new addition - Add accessible Save or Remove controls and prevent repeated clicks.
    const button = document.createElement("button");
    const alreadySaved = saved.some(item => item.id === job.id);
    button.textContent = isSaved ? "Remove" : alreadySaved ? "Saved" : "Save";
    button.disabled = busy || (!isSaved && alreadySaved);
    button.setAttribute("aria-label", `${button.textContent} ${job.title} at ${job.company}`);
    button.addEventListener("click", () => change(job.id, isSaved));
    li.append(button);
    target.append(li);
  }
}
// new addition - Refresh both lists after saved state changes.
function redraw() { render(list, jobs, false); render(savedList, saved, true); }
// new addition - Save or remove a job through the API and refresh saved jobs.
async function change(id, remove) {
  busy = true; status.textContent = ""; redraw();
  try {
    await request(remove ? `/api/saved/${encodeURIComponent(id)}` : "/api/saved", remove
      ? { method: "DELETE" }
      : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jobId: id }) });
    saved = await request("/api/saved");
    status.textContent = remove ? "Job removed." : "Job saved.";
  } catch (error) { status.textContent = error.message; }
  finally { busy = false; redraw(); }
}
// code change - Load search results and ignore responses from older searches.
async function show() {
  const current = ++version;
  try {
    const result = await request(`/api/jobs?q=${encodeURIComponent(search.value)}`);
    if (current === version) { jobs = result; redraw(); }
  } catch (error) { if (current === version) status.textContent = error.message; }
}
// code change - Read the current search value inside show.
search.addEventListener("input", show);
// new addition - Restore saved jobs from the server when the page loads.
try { saved = await request("/api/saved"); }
catch (error) { status.textContent = error.message; }
// code change - Load jobs after restoring the saved list.
await show();
