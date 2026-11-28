
import { profiles, suggest, example, run, summarize } from "./office-engine.mjs";

const $ = id => document.getElementById(id);
const label = id => profiles.find(profile => profile.id === id)?.label ?? id;
const storageKey = "office-demo-session-v1";
let selected = [];
let session = load();

function load() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey));
    return saved?.brief?.topic && Array.isArray(saved.entries) ? saved : null;
  } catch {
    return null;
  }
}

function save() {
  try {
    sessionStorage.setItem(storageKey, JSON.stringify(session));
  } catch {
    $("office-status").textContent = "La sesión está disponible mientras esta página permanezca abierta.";
  }
}

function element(tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

function button(text, accessibleName, action) {
  const node = element("button", text);
  node.type = "button";
  node.setAttribute("aria-label", accessibleName);
  node.addEventListener("click", action);
  return node;
}

function selectTeam(ids) {
  selected = [...ids];
  for (const input of $("choices").querySelectorAll("input")) input.checked = selected.includes(input.value);
  renderOrder();
}

function renderOrder(focusId, direction) {
  const order = $("order");
  order.replaceChildren();
  selected.forEach((id, index) => {
    const row = element("li", "");
    row.className = "team-row";
    row.append(element("span", (index + 1) + ". " + label(id)));
    for (const [offset, symbol, name] of [[-1, "↑", "Adelantar"], [1, "↓", "Retrasar"]]) {
      const control = button(symbol, name + " " + label(id), () => {
        const next = index + offset;
        [selected[index], selected[next]] = [selected[next], selected[index]];
        renderOrder(id, offset);
      });
      control.disabled = !selected[index + offset];
      row.append(control);
      if (focusId === id && direction === offset && !control.disabled) queueMicrotask(() => control.focus());
    }
    order.append(row);
    if (focusId === id && !selected[index + direction]) queueMicrotask(() => row.querySelector("button:not(:disabled)")?.focus());
  });
}

for (const profile of profiles) {
  const choice = element("label", "");
  const input = document.createElement("input");
  input.type = "checkbox";
  input.value = profile.id;
  input.addEventListener("change", () => {
    selectTeam(input.checked ? [...selected, profile.id] : selected.filter(id => id !== profile.id));
    $("suggestion").textContent = "";
  });
  choice.append(input, document.createTextNode(profile.label));
  $("choices").append(choice);
  const option = element("option", profile.label);
  option.value = profile.id;
  $("follow-profile").append(option);
}

function openDesk() {
  $("topic").focus();
}

$("desk").addEventListener("click", openDesk);
$("consult").addEventListener("click", event => {
  selectTeam([event.currentTarget.dataset.profile]);
  $("suggestion").textContent = "";
  openDesk();
});
$("sample").addEventListener("click", () => {
  for (const id of ["topic", "goal", "context"]) $(id).value = example[id];
  $("suggestion").textContent = "";
  $("goal").focus();
});
$("suggest").addEventListener("click", () => {
  const goal = $("goal").value.trim();
  if (!goal) {
    $("goal").focus();
    $("suggestion").textContent = "Escribí qué querés obtener para sugerir un equipo.";
    return;
  }
  selectTeam(suggest(goal));
  $("suggestion").textContent = selected.map(id => {
    const profile = profiles.find(candidate => candidate.id === id);
    return profile.label + " — " + profile.purpose;
  }).join(" ");
});

$("brief").addEventListener("submit", event => {
  event.preventDefault();
  const brief = Object.fromEntries(["topic", "goal", "context"].map(id => [id, $(id).value.trim()]));
  if (!brief.topic || !brief.goal || !selected.length) {
    $("office-status").textContent = "Completá tema y objetivo y elegí al menos un perfil.";
    return;
  }
  session = run({ brief, entries: [] }, selected);
  update("Sesión iniciada.");
  $("session-title").focus();
});

$("follow-up").addEventListener("submit", event => {
  event.preventDefault();
  const action = event.submitter?.value ?? "reply";
  const id = $("follow-profile").value;
  const message = $("message").value.trim();
  const participated = session.entries.some(entry => entry.profile === id);
  if (action === "add" ? participated : !participated || !message) {
    $("office-status").textContent = action === "add" ? "Elegí un perfil que aún no participó." : "Elegí un perfil que ya participó y escribí tu mensaje.";
    return;
  }
  session = run(session, [id], action, message);
  $("message").value = "";
  update("Se agregó un aporte de " + label(id) + ".");
  $("transcript").lastElementChild.focus();
});

$("close-round").addEventListener("click", () => {
  session = { ...session, closed: true };
  update("Resumen de la ronda disponible.");
  $("summary").firstElementChild.focus();
});

function sectionList(parent, heading, items) {
  parent.append(element("h4", heading));
  const list = element("ul", "");
  for (const item of items) list.append(element("li", item));
  parent.append(list);
}

function update(status) {
  $("office-status").textContent = status;
  save();
  render();
}

function renderBoard() {
  const entries = session?.entries ?? [];
  const latest = entries.at(-1);
  const participants = new Set(entries.map(entry => entry.profile));
  $("board-topic").textContent = session?.brief.topic ?? "Todavía no hay un tema en la mesa.";
  $("table-topic").textContent = session?.brief.topic ?? "Abrir agenda";
  $("board-status").textContent = !session ? "La junta está por empezar." :
    (session.closed ? "Ronda cerrada" : "Ronda abierta") + " · " + participants.size + " perfiles · " + entries.length + " aportes simulados";
  $("board-note").hidden = !latest;
  $("board-note").textContent = latest ? "Último aporte · " + label(latest.profile) + " — " + latest.proposal : "";
  $("board-link").hidden = !session;
  $("board-link").href = session?.closed ? "#summary" : "#session";
  $("board-link").textContent = session?.closed ? "Ver resumen de la junta ↓" : "Ver aportes de la junta ↓";
  for (const seat of $("rooms").querySelectorAll(".character-seat")) {
    const id = seat.dataset.profile;
    const isLatest = id === latest?.profile;
    seat.dataset.participation = isLatest ? "latest" : participants.has(id) ? "joined" : "available";
    seat.querySelector(".character-status").textContent = isLatest ? "Último aporte" :
      participants.has(id) ? "En la junta" : "";
  }
}

function render() {
  renderBoard();
  if (!session) return;
  $("session").hidden = false;
  $("session-title").textContent = session.brief.topic;
  $("session-goal").textContent = session.brief.goal;
  const transcript = $("transcript");
  transcript.replaceChildren();
  for (const entry of session.entries) {
    const card = element("article", "");
    card.className = "contribution";
    card.tabIndex = -1;
    card.append(element("h4", "#" + entry.id + " · " + label(entry.profile) + " · Borrador simulado"));
    card.append(element("p", "Versión del perfil por hash: " + entry.version));
    if (entry.message) card.append(element("p", "Tu mensaje: " + entry.message));
    card.append(element("p", entry.proposal));
    if (entry.contextNote) card.append(element("p", entry.contextNote));
    if (entry.received.length) sectionList(card, "Aportes recibidos", entry.received.map(item => "#" + item.id + " · " + label(item.profile) + " · " + item.proposal));
    sectionList(card, "Fuentes y supuestos", [...entry.sources.map(source => source.ref), ...entry.assumptions]);
    if (entry.question) card.append(element("p", "Pregunta abierta: " + entry.question));
    card.append(element("p", "Siguiente paso: " + entry.next));
    transcript.append(card);
  }
  const summary = $("summary");
  summary.hidden = !session.closed;
  summary.replaceChildren();
  if (!session.closed) return;
  const heading = element("h3", "Resumen de la ronda");
  heading.tabIndex = -1;
  summary.append(heading);
  const result = summarize(session);
  sectionList(summary, "Propuestas", result.proposals);
  sectionList(summary, "Preguntas abiertas", result.questions.length ? result.questions : ["Sin preguntas abiertas registradas."]);
  sectionList(summary, "Discrepancias", result.discrepancies.length ? result.discrepancies : ["Sin discrepancias de traspaso detectadas en esta ronda simulada."]);
  sectionList(summary, "Fuentes", result.sources);
  sectionList(summary, "Revisión humana", result.review);
}

render();
