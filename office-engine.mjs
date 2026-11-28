
export const profiles = [
  ["functional-designer", "Diseño funcional", "Definir reglas y criterios observables."],
  ["qas-designer", "Diseño QA", "Diseñar casos y revisar cobertura."],
  ["test-data-preparer", "Datos de prueba", "Especificar variantes y datos."],
  ["automation-implementer", "Automatización", "Preparar verificaciones repetibles."],
  ["qa-execution-reporter", "Resultados QA", "Precisar la evidencia necesaria para reportar."],
].map(([id, label, purpose], index) => ({ id, label, purpose, version: ["f85d7cffc1f065a3fdd76a3a776ae7db82ce6662","20669e1b948ea17d28b5280c4b130e2ff0a6b05a","70e33729bdc2f4e3afcf2e07273808f4814c0fc7","d7eba8086ac249a836600f7907428cb8bf1f77d8","d8b1dca9e6307d092a5314b5f72f59c315ed4d45"][index] }));

const [functional, qa, data, automation, reporter] = profiles.map(profile => profile.id);

export function suggest(goal) {
  const normalized = goal.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const team = [];
  if (/regla|criterio|defini|requisito/.test(normalized)) team.push(functional);
  if (/prueba|valid|cobertura|caso/.test(normalized)) team.push(qa);
  if (/dato|variante|dataset/.test(normalized)) team.push(data);
  if (/automat|script/.test(normalized)) team.push(automation);
  if (/report|resultad|evidencia/.test(normalized)) team.push(reporter);
  return team.length ? team : [functional, qa];
}

export const example = {
  topic: "Validación de un formulario de solicitudes",
  goal: "Definir la regla, diseñar pruebas y preparar datos para impedir solicitudes duplicadas.",
  context: "Ejemplo sintético. Se propone detectar duplicados por correo y referencia.",
};

function simulation(brief, id, previous) {
  const isForm = /formulario/i.test(brief.topic);
  const prior = role => [...previous].reverse().find(entry => entry.profile === role);
  const rule = isForm ? "Si ya existe una solicitud con la misma clave, mostrar un aviso y conservar los campos ingresados." :
    "Expresar la condición de entrada, el resultado observable y qué debe ocurrir ante una excepción.";
  switch (id) {
    case functional: return [rule, isForm ? "¿Qué campos forman la clave de duplicidad y qué normalización se aplica?" : "¿Qué condición decide si el resultado es aceptable?", "Confirmar la regla con la persona responsable."];
    case qa: return [isForm ? "Diseñar tres casos: clave nueva, clave repetida y coincidencia parcial." : "Proponer un caso válido, una excepción y un límite del criterio.", prior(functional) ? "" : "¿Cuál es el criterio de aceptación y qué versión debemos usar?", "Confirmar resultados esperados y evidencia por caso."];
    case data: return [isForm ? "Preparar registros ficticios con clave nueva, repetida y parcialmente coincidente." : "Preparar una variante válida y otra inválida por condición, con entradas y oráculos identificables.", prior(qa) ? "" : "¿Qué casos necesitan datos y qué campos forman sus claves?", "Vincular cada variante al caso que la usa."];
    case automation: return ["Proponer un plan parametrizado con aserciones y captura de evidencia por caso.", "¿Qué versión del diseño está aprobada y en qué entorno se puede verificar?", "Confirmar diseño y entorno antes de implementar."];
    case reporter: return ["Resultado inconcluso. La ronda simulada contiene propuestas y carece de registros de ejecución.", "¿Dónde están los registros originales, su entorno y el ID de ejecución?", "Conciliar resultados cuando exista evidencia observada."];
    default: throw new Error("Perfil desconocido.");
  }
}

export function run(session, ids, action = "start", message = "") {
  const entries = [...session.entries];
  for (const id of ids) {
    const profile = profiles.find(candidate => candidate.id === id);
    if (!profile) throw new Error("Perfil desconocido.");
    const earlier = [...new Map(entries.map(entry => [entry.profile, entry])).values()];
    const [proposal, question, next] = simulation(session.brief, id, earlier);
    const own = earlier.find(entry => entry.profile === id);
    const dependencies = { [qa]: [functional], [data]: [qa], [automation]: [qa, data], [reporter]: [qa, automation] };
    const received = earlier.filter(entry => dependencies[id]?.includes(entry.profile));
    const contextNote = message
      ? "Aclaración para contrastar con el borrador: «" + message + "». Queda pendiente confirmar cómo afecta la propuesta."
      : "";
    const revision = action === "review" && own
      ? "Revisar el aporte #" + own.id + " contra el objetivo y los supuestos antes de aprobarlo."
      : next;
    entries.push({
      id: entries.length + 1, profile: id, version: profile.version, action, message,
      mode: "simulated", state: "draft",
      objective: session.brief.goal,
      proposal, question, next: revision, contextNote,
      assumptions: ["El tema y el contexto son sintéticos. Las propuestas requieren revisión."],
      sources: [{ ref: "Tema y objetivo ingresados en la demo" }, ...(session.brief.context ? [{ ref: "Contexto sintético ingresado" }] : [])],
      received: received.map(entry => ({ id: entry.id, profile: entry.profile, proposal: entry.proposal })),
    });
  }
  return { ...session, entries, closed: false };
}

export function summarize(session) {
  const latest = [...new Map(session.entries.map(entry => [entry.profile, entry])).values()];
  return {
    proposals: latest.map(entry => entry.proposal),
    questions: latest.filter(entry => entry.question).map(entry => entry.question),
    discrepancies: [
      ...latest.filter(entry => entry.profile === qa && !entry.received.length && latest.some(item => item.profile === functional))
        .map(() => "Diseño QA elaboró su propuesta antes de recibir el criterio de Diseño funcional."),
      ...latest.filter(entry => entry.profile === data && !entry.received.length && latest.some(item => item.profile === qa))
        .map(() => "Datos de prueba elaboró sus variantes antes de recibir los casos de Diseño QA."),
    ],
    sources: [...new Set(latest.flatMap(entry => entry.sources.map(source => source.ref)))],
    review: [...new Set(latest.map(entry => entry.next))],
  };
}
