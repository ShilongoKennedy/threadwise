import type { PageId } from "../content";
import { destinationById, originById } from "../lanes";
import type { Simulation } from "../model";
import { productById } from "../products";

const BEATS: Record<
  Exclude<PageId, "home">,
  { kicker: string; title: string; body: (sim: Simulation) => string }
> = {
  economics: {
    kicker: "01 · The counted kilo",
    title: "The cargo leaves the plant as a price, and arrives as a saleable kilo.",
    body: (sim) => {
      const origin = originById(sim.inputs.origin);
      const dest = destinationById(sim.inputs.destination);
      return `${productById(sim.inputs.product).name} moves from ${origin.plant.name} toward ${dest.city}. Direct pays for whole containers. The ${sim.hubName} hub buys the lot and sells kilos. The figures on this page are that choice.`;
    },
  },
  incoterms: {
    kicker: "02 · The named place",
    title: "Risk leaves the seller at a port, a gate, or a warehouse. The landed cost stays.",
    body: (sim) =>
      `On ${sim.laneTitle}, the Incoterm names who books each leg. It does not remove a cost from the journey into ${destinationById(sim.inputs.destination).city}.`,
  },
  desk: {
    kicker: "03 · Three chairs",
    title: "The same lane pays a different profit depending on who is sitting down.",
    body: (sim) =>
      `The buyer in ${destinationById(sim.inputs.destination).city}, the exporter at ${originById(sim.inputs.origin).plant.name}, and the ${sim.hubName} hub read one set of costs from three seats.`,
  },
  lab: {
    kicker: "04 · A shock on the lane",
    title: "Volume, delay, payment, and the exchange rate can reverse the cheaper route.",
    body: (sim) =>
      `The geography of ${sim.laneTitle} stays put. A smaller order, a hold, Net 60, or a weaker euro changes saleable kilos and cash.`,
  },
  method: {
    kicker: "05 · How the figures were built",
    title: "One lane stays locked. Every other lane is a planning case with the sources named.",
    body: () =>
      "Namibia chilled beef to Helsinki by sea, via Rotterdam, stays on the Day 1 workbook. The freight proxies, unit values, exchange rate, and duty rule are written below.",
  },
  world: {
    kicker: "World",
    title: "The desk is live.",
    body: () =>
      "A persistent career sandbox: choose a chair, choose a way in, and let the AI-run market answer.",
  },
  case: {
    kicker: "Guided case",
    title: "The locked Namibia–Finland case is still here.",
    body: () =>
      "The workbook mission remains as the guided reference layer. The world is the open desk.",
  },
  mission: {
    kicker: "06 · First mission",
    title: "Sit in a chair, make a decision, and watch the volume change the answer.",
    body: () =>
      "Mission 01 follows the locked workbook lane from a 12 MT pilot to the 44 MT baseline. The seats are separate, the progress stays local, and the AI coach has to cite the mission source pack.",
  },
  lane: {
    kicker: "07 · The locked lane",
    title: "The story of the cost, without the seat.",
    body: () =>
      "The editorial voyage, the cost rooms and the workbook method remain available as the reference layer behind the mission.",
  },
  cohort: {
    kicker: "08 · Instructor room",
    title: "What the chairs did.",
    body: () =>
      "Import anonymous learning-record codes from student debriefs and see seat, route, terms, transfer and diagnostic patterns without an account.",
  },
};

export function LaneStory({ page, sim }: { page: Exclude<PageId, "home">; sim: Simulation }) {
  const beat = BEATS[page];
  const origin = originById(sim.inputs.origin);
  const dest = destinationById(sim.inputs.destination);
  return (
    <section className="lane-story">
      <div className="lane-story-copy">
        <p className="kicker">{beat.kicker}</p>
        <h2>{beat.title}</h2>
        <p>{beat.body(sim)}</p>
      </div>
      <ol className="lane-story-chain">
        <li>
          <span>01</span>
          <strong>{origin.plant.name}</strong>
          <em>Plant</em>
        </li>
        <li>
          <span>02</span>
          <strong>{sim.inputs.haul === "air" ? origin.airport.name : origin.port.name}</strong>
          <em>Load</em>
        </li>
        <li>
          <span>03</span>
          <strong>{sim.hubName}</strong>
          <em>Hub call</em>
        </li>
        <li>
          <span>04</span>
          <strong>{dest.city}</strong>
          <em>Landed</em>
        </li>
      </ol>
    </section>
  );
}
