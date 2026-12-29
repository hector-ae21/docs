import type { Destination, ExternalSite, ProjectGroup } from "../../types/home.ts";
import type { Language, Localized } from "../../types/contract.ts";
import { DIDACTIKA_URL, RESILIENTMQ_URL } from "./site.ts";

/** Address of the list of every project in each language. */
export const catalogueAddress: Record<Language, string> = { en: "/projects/", es: "/es/proyectos/" };

/** Groups of projects, in the order of the home page; `products.json` says which one each is in. */
export const projectGroups: ProjectGroup[] = [
  {
    id: "policy",
    name: { en: "Policy as code", es: "Políticas como código" },
    intro: {
      en: "Keep the settings of your repositories in a file, read the plan and apply only what you approve.",
      es: "Guarda la configuración de tus repositorios en un fichero, lee el plan y aplica solo lo que apruebes.",
    },
    layout: "pair",
  },
  {
    id: "agents",
    name: { en: "For coding agents", es: "Para agentes de código" },
    intro: {
      en: "Give your agent the map of the code and a method to document what it builds.",
      es: "Dale a tu agente el mapa del código y un método para documentar lo que construye.",
    },
    layout: "rows",
  },
  {
    id: "libraries",
    name: { en: "Libraries", es: "Librerías" },
    intro: {
      en: "Code you install in your application, typed from end to end.",
      es: "Código que instalas en tu aplicación, tipado de principio a fin.",
    },
    layout: "wide",
  },
];

/** Group of a product that names none of the others. */
export const otherGroup: ProjectGroup = {
  id: "other",
  name: { en: "More projects", es: "Más proyectos" },
  intro: { en: "The rest of what is documented here.", es: "El resto de lo que se documenta aquí." },
  layout: "wide",
};

/** Repositories drawn at the top of the home page, at most six. */
export const featured: string[] = [
  "hector-ae21/octoform",
  "hector-ae21/kitsuform",
  "hector-ae21/ai_sharedgraph",
  "hector-ae21/ai_rup-flow",
  "hector-ae21/http-response-client",
];

const destination = (repo: string, page: string, label: Localized): Destination => ({ repo: `hector-ae21/${repo}`, page, label });

/** Short links under the search field. */
export const shortcuts: Destination[] = [
  destination("octoform", "getting-started/index", { en: "Start with Octoform", es: "Empezar con Octoform" }),
  destination("ai_sharedgraph", "getting-started/quick-start", { en: "Sharedgraph quick start", es: "Sharedgraph en minutos" }),
  destination("ai_rup-flow", "getting-started/installation", { en: "Install rup-flow", es: "Instalar rup-flow" }),
  destination("http-response-client", "reference/errors", { en: "HTTP errors", es: "Errores HTTP" }),
];

export const tasks: Destination[] = [
  destination("octoform", "guides/plan-and-apply", { en: "Review a change before applying it", es: "Revisar un cambio antes de aplicarlo" }),
  destination("kitsuform", "guides/correct-drift", { en: "Detect and correct drift", es: "Detectar y corregir desviaciones" }),
  destination("ai_sharedgraph", "getting-started/quick-start", { en: "Find who calls a function", es: "Saber quién llama a una función" }),
  destination("ai_rup-flow", "getting-started/first-documentation", { en: "Turn requirements into diagrams", es: "Convertir requisitos en diagramas" }),
  destination("http-response-client", "getting-started/first-error", { en: "Return typed HTTP errors", es: "Devolver errores HTTP tipados" }),
  destination("octoform", "automation/reviewed-apply", { en: "Run it in a pipeline", es: "Ejecutarlo en un pipeline" }),
];

export const externalSites: ExternalSite[] = [
  {
    name: "Didactika Docs",
    href: DIDACTIKA_URL,
    summary: { en: "Moodle plugins and services of Didactika.", es: "Plugins de Moodle y servicios de Didactika." },
  },
  {
    name: "ResilientMQ",
    href: RESILIENTMQ_URL,
    summary: { en: "Resilient RabbitMQ events for Node.js, on GitHub.", es: "Eventos resilientes de RabbitMQ para Node.js, en GitHub." },
  },
];
