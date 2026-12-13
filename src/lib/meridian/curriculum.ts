export type Track = "Trade theory" | "The global economy" | "Political economy" | "Research craft";

export type Concept = {
  slug: string;
  n: string;
  track: Track;
  title: string;
  question: string;
  brief: string[];
  terms: { term: string; meaning: string }[];
  source: { title: string; author: string; year: string; url: string; note: string };
  check: string;
  model?: string;
  politics?: string;
  misreading?: string;
};

export const CONCEPTS: Concept[] = [
  {
    slug: "comparative-advantage",
    n: "01",
    track: "Trade theory",
    title: "Comparative advantage",
    question: "Why do countries trade even when one is better at everything?",
    brief: [
      "Trade is not a reward for being productive. It is a pattern of specialisation. The older idea of absolute advantage says a country should export what it produces most efficiently. Comparative advantage makes a stranger and more useful claim: even a country that is worse at everything can gain by specialising where its disadvantage is smallest.",
      "The relevant cost is opportunity cost — what a country gives up when it moves labour and capital into one activity rather than another. If Namibia is relatively better at beef and Finland is relatively better at machinery, both can gain by trading, even if Finland is more productive in both sectors.",
      "The result is about the size of the pie, not how it is divided. Trade can raise aggregate output while hurting particular workers, regions or firms. That distributional question is where economics ends and politics begins.",
    ],
    terms: [
      { term: "Opportunity cost", meaning: "The value of the next-best thing a country could produce with the same resources." },
      { term: "Absolute advantage", meaning: "Producing more output with the same inputs." },
      { term: "Comparative advantage", meaning: "Producing at a lower opportunity cost relative to another country." },
      { term: "Factor endowments", meaning: "The land, labour, capital and skills a country has available." },
    ],
    source: {
      title: "On the Principles of Political Economy and Taxation",
      author: "David Ricardo",
      year: "1817",
      url: "https://www.econlib.org/library/Ricardo/ricP.html",
      note: "Read the chapter on foreign trade for the original numerical example. Notice what the model leaves out: firms, distance, power and adjustment costs.",
    },
    check: "A country is more productive in every industry than its trading partner. Can it still gain from trade? Explain using opportunity cost, and name one group inside the country that might lose.",
    model: "Two goods, two countries, one factor of production. Relative prices differ before trade; each country specialises where its opportunity cost is lower; trade moves both toward a higher indifference curve. The model is about relative, not absolute, productivity.",
    politics: "The aggregate gain does not compensate the losers automatically. Adjustment is slow, regional and often concentrated. This is why trade liberalisation is politically contested even when economists agree on the aggregate result.",
    misreading: "Comparative advantage does not say every country should specialise in raw materials. It says specialise where opportunity cost is lowest — and that can change with investment, skills and infrastructure.",
  },
  {
    slug: "gravity-model",
    n: "02",
    track: "Trade theory",
    title: "The gravity model",
    question: "Why does trade fall so sharply with distance?",
    brief: [
      "The gravity model is the workhorse of empirical trade. It predicts that trade between two countries rises with the product of their economic sizes and falls with the distance between them. The name comes from physics, but the logic is economic: larger markets demand more, and distance costs money, time and uncertainty.",
      "Distance is a proxy, not an explanation. It stands in for transport costs, border formalities, information costs, language, colonial history and the absence of a direct route. A country can be physically close and commercially distant if the border is slow or the relationship is thin.",
      "Modern gravity models add multilateral resistance: trade between two countries depends on how attractive their alternatives are. If a nearby market becomes harder to access, trade may divert rather than grow. This is why a simple distance coefficient should never be read as a causal estimate on its own.",
    ],
    terms: [
      { term: "Bilateral trade", meaning: "Trade between two specific countries." },
      { term: "Trade cost", meaning: "Everything that makes selling across a border more expensive than selling at home." },
      { term: "Multilateral resistance", meaning: "The effect of a country's access to all other markets on its trade with any one partner." },
      { term: "Gravity equation", meaning: "A model relating trade flows to market size and distance or trade costs." },
    ],
    source: {
      title: "Shaping the World Economy",
      author: "Jan Tinbergen",
      year: "1962",
      url: "https://openalex.org/works?search=Tinbergen%20Shaping%20the%20World%20Economy",
      note: "Tinbergen's empirical formulation is the origin of the gravity equation. Compare it with Anderson and van Wincoop's later critique of omitted resistance terms.",
    },
    check: "Two neighbouring countries trade less than the gravity model predicts. Name three explanations that are not simply 'distance', and say what data you would need to distinguish them.",
    model: "Trade_ij = G × (GDP_i × GDP_j) / distance_ij^θ. In practice, GDP, distance, borders, language, colonial ties and policy variables are estimated together. Coefficients are averages across very different goods, firms and routes.",
    politics: "Governments can change gravity. A new port, a streamlined border, a direct flight, a trade agreement or a political rupture can shift trade costs without changing geography.",
    misreading: "A large distance coefficient does not prove that geography determines trade. It may be capturing weak logistics, missing information or policy barriers that happen to correlate with distance.",
  },
  {
    slug: "trade-costs",
    n: "03",
    track: "The global economy",
    title: "Trade costs",
    question: "What actually makes a border expensive?",
    brief: [
      "Trade costs are the wedge between the price a producer receives and the price a buyer pays. They include freight and insurance, but also tariffs, customs delays, compliance, currency conversion, contract enforcement, information and the risk of spoilage or non-payment.",
      "Economists often express these costs as an ad valorem equivalent: a percentage of the good's value. That lets a one-week delay, a certificate of origin or a missing cold-chain link be compared with a tariff. The comparison is imperfect, but it makes hidden costs visible.",
      "For perishable goods and small firms, time and uncertainty can matter more than the average tariff. A reliable route with a predictable delay may be worth more than a cheaper route with a volatile one. This is why trade facilitation is not a technical afterthought; it changes which firms can participate at all.",
    ],
    terms: [
      { term: "Ad valorem equivalent", meaning: "A non-tariff cost expressed as a percentage of the good's value." },
      { term: "Trade facilitation", meaning: "Simplifying and speeding up the movement of goods across borders." },
      { term: "Compliance cost", meaning: "The cost of meeting rules, documentation and product requirements." },
      { term: "Sunk cost", meaning: "A cost paid once, before entering a market, that cannot be recovered if the attempt fails." },
    ],
    source: {
      title: "Trade costs and the gains from trade",
      author: "James Anderson and Eric van Wincoop",
      year: "2004",
      url: "https://openalex.org/works?search=Anderson%20van%20Wincoop%20trade%20costs",
      note: "Use the paper to see how trade costs are modelled, then ask what a single ad valorem number cannot capture: timing, uncertainty and firm capacity.",
    },
    check: "A tariff is 4%, but customs takes nine days and rejects one in ten shipments. How would you compare the two costs? What would you need to know about the product and the firm?",
    model: "Trade costs drive a wedge between exporter and importer prices. In gravity models they are often absorbed into distance and border terms; in firm-level work they affect the decision to enter, not just the volume once inside.",
    politics: "Trade costs are distributional. Large firms can absorb fixed compliance costs; small firms cannot. A policy that lowers average costs can still leave the smallest exporters outside the market.",
    misreading: "Low tariffs do not mean low trade costs. The visible border tax is only one part of the wedge, and often not the binding one.",
  },
  {
    slug: "scale-and-variety",
    n: "04",
    track: "Trade theory",
    title: "Scale, variety and intra-industry trade",
    question: "Why do similar countries trade so much with each other?",
    brief: [
      "Comparative advantage explains trade between different economies. It struggles to explain why Finland and Germany exchange cars, machines and chemicals that look alike. Much of modern trade is intra-industry: countries buy and sell varieties of the same product.",
      "Economies of scale and consumer preference for variety are the standard explanation. Firms specialise in a narrow product range to lower average costs, while consumers want many varieties. Trade expands the market, allowing more varieties to survive.",
      "This changes the politics of trade. Adjustment is not simply moving workers from an inefficient sector to an efficient one. It can mean losing a variety, a brand or a region while the aggregate category grows.",
    ],
    terms: [
      { term: "Intra-industry trade", meaning: "Two-way trade in products belonging to the same industry." },
      { term: "Economies of scale", meaning: "Average costs fall as output rises." },
      { term: "Monopolistic competition", meaning: "Many firms sell differentiated products with some market power." },
      { term: "Love of variety", meaning: "Consumers gain from having more differentiated products available." },
    ],
    source: {
      title: "Scale Economies, Product Differentiation, and the Pattern of Trade",
      author: "Paul Krugman",
      year: "1980",
      url: "https://openalex.org/works?search=Krugman%20scale%20economies%20product%20differentiation",
      note: "Read the model for the mechanism, not the algebra. Ask why the result depends on trade costs and on consumers valuing variety.",
    },
    check: "Why might two rich countries trade more with each other than a rich country trades with a poor one? Give one explanation from comparative advantage and one from scale and variety.",
    model: "Firms face fixed costs and differentiated demand. Trade increases market size, raises output per variety and lowers average cost, while consumers gain access to more varieties.",
    politics: "The gains are real but diffuse, while the losses can be concentrated in specific plants and towns. Trade adjustment policy is therefore about place, not just sector.",
    misreading: "Intra-industry trade does not mean the two countries are identical. It means the product category is broad enough to contain different varieties, qualities and stages of production.",
  },
  {
    slug: "heterogeneous-firms",
    n: "05",
    track: "Trade theory",
    title: "Heterogeneous firms",
    question: "Why do only some firms export?",
    brief: [
      "Countries do not trade; firms do. Melitz's insight is that firms differ in productivity, and exporting involves fixed costs: market research, certification, logistics, a distributor, a sales office. Only firms productive enough to cover those costs enter foreign markets.",
      "Trade liberalisation therefore has a selection effect. It can raise average industry productivity by expanding the most productive exporters and contracting the least productive domestic firms — even if the aggregate effect on employment is small or negative.",
      "This is one of the most important bridges between trade theory and supply-chain reality. A country can have a comparative advantage and still have few exporters, because the firms that would need to act are too small, too undercapitalised or too far from the border.",
    ],
    terms: [
      { term: "Firm heterogeneity", meaning: "Firms within an industry differ in productivity, size and capability." },
      { term: "Fixed export cost", meaning: "A cost paid to enter a foreign market regardless of how much is sold." },
      { term: "Selection effect", meaning: "Trade changes which firms survive and grow, not just how much each firm sells." },
      { term: "Sunk cost", meaning: "An entry cost that cannot be recovered if the firm withdraws." },
    ],
    source: {
      title: "The Impact of Trade on Intra-Industry Reallocations and Aggregate Industry Productivity",
      author: "Marc Melitz",
      year: "2003",
      url: "https://openalex.org/works?search=Melitz%202003%20intra-industry%20reallocations",
      note: "Focus on the selection mechanism and the fixed cost of exporting. Then ask which of those costs are actually fixed for a small agri-food exporter.",
    },
    check: "A country has a comparative advantage in a product, but very few firms export it. Using the heterogeneous-firms framework, name three barriers that could explain the gap.",
    model: "Firms draw productivity from a distribution. Exporting requires a fixed cost. Only firms above a productivity threshold export; trade liberalisation lowers the threshold and reallocates market share toward exporters.",
    politics: "The firms that survive trade are not the same as the workers who lose. Productivity gains at the industry level can coexist with plant closures and regional decline.",
    misreading: "The model does not say trade always raises productivity. It says selection can raise average productivity while total employment or output in the sector falls.",
  },
  {
    slug: "global-value-chains",
    n: "06",
    track: "The global economy",
    title: "Global value chains",
    question: "Who actually controls a product that crosses five borders?",
    brief: [
      "A product is rarely made in one country. Design, components, assembly, branding, logistics and retail can be spread across several. Global value chain analysis asks how those activities are coordinated and where value is captured.",
      "Governance matters. A lead firm may set standards, control the brand and decide which suppliers enter the chain. Suppliers can be tightly managed, relational or modular. Upgrading is not automatic: a firm can learn to produce more without capturing more value.",
      "For a thesis on bilateral trade, this is a crucial correction. Bilateral customs data records where a good crosses a border, not where the value was created or who controlled the transaction. Supply-chain interviews are often needed to see the actors behind the flow.",
    ],
    terms: [
      { term: "Value added", meaning: "The value a firm or country adds to inputs before selling the product onward." },
      { term: "Chain governance", meaning: "How power and coordination are distributed among firms in a value chain." },
      { term: "Upgrading", meaning: "Moving to higher-value activities, not merely producing more." },
      { term: "Rules of origin", meaning: "Rules that determine which country a product is considered to come from for trade purposes." },
    ],
    source: {
      title: "The governance of global value chains",
      author: "Gary Gereffi, John Humphrey and Timothy Sturgeon",
      year: "2005",
      url: "https://openalex.org/works?search=Gereffi%20Humphrey%20Sturgeon%20global%20value%20chains",
      note: "Read the governance typology. Then ask where a Namibian exporter or a Finnish importer would sit in it — and who sets the terms.",
    },
    check: "A country exports more by value, but its firms capture a smaller share of the final price. Is that upgrading? What evidence would you need to answer?",
    model: "Activities are decomposed into tasks; lead firms coordinate suppliers through market, modular, relational, captive or hierarchy governance; value capture depends on capabilities, bargaining power and control over bottlenecks.",
    politics: "Chain governance is power. Standards, trademarks, retail access and finance can be more consequential than tariffs, and they are often private rather than public rules.",
    misreading: "Gross export value is not the same as domestic value added. A country can be a large exporter in the data while its firms capture a small slice of the final product.",
  },
  {
    slug: "trade-policy",
    n: "07",
    track: "Political economy",
    title: "Trade policy is domestic policy",
    question: "Why do governments choose tariffs that hurt consumers?",
    brief: [
      "A tariff is a tax on imports, but it is also a political instrument. It protects a domestic producer, raises revenue, signals toughness or buys support from a coalition. The consumers who pay are numerous but diffuse; the producers who gain are few and organised.",
      "This is the logic of collective action. A small group with a concentrated stake can lobby more effectively than a large group with a small per-person cost. The result is not necessarily a deliberate plan; it can be a path-dependent settlement among interests.",
      "Trade policy also creates trade diversion. A preferential agreement can redirect imports from a more efficient non-member to a less efficient member. The agreement may still be welfare-improving overall, but the diversion is a real cost that should be named.",
    ],
    terms: [
      { term: "Tariff", meaning: "A tax on imported goods." },
      { term: "Non-tariff measure", meaning: "A policy other than a tariff that affects imports, such as standards or licensing." },
      { term: "Trade diversion", meaning: "Trade shifted from a more efficient non-member to a preferential partner." },
      { term: "Collective action", meaning: "Organising a group to pursue a shared political goal, harder when benefits are diffuse." },
    ],
    source: {
      title: "The Political Economy of Trade Policy",
      author: "Dani Rodrik",
      year: "1995",
      url: "https://openalex.org/works?search=Rodrik%20political%20economy%20of%20trade%20policy",
      note: "Use the survey to separate efficiency arguments from distributional and institutional explanations. Ask which model fits the policy you are studying.",
    },
    check: "A government keeps a tariff that most economists say reduces welfare. Give two political explanations that do not rely on the government being irrational.",
    model: "Policy is chosen through institutions and coalitions. Concentrated producer interests, revenue needs, ideology and external pressure can all sustain protection even when aggregate welfare falls.",
    politics: "The key question is not 'is the policy optimal?' but 'who has the power to change it, and what would they gain?' That is the political economy layer.",
    misreading: "A welfare loss does not mean the policy has no rationale. It may be redistributing income, building a coalition or protecting a strategic capability.",
  },
  {
    slug: "standards",
    n: "08",
    track: "Political economy",
    title: "Standards are borders",
    question: "When does a food standard protect consumers and when does it protect producers?",
    brief: [
      "Sanitary and phytosanitary standards, labelling rules and certification schemes are meant to manage risk. They also create fixed costs, audit trails and information requirements that small exporters may struggle to meet.",
      "The same standard can be a public-health measure and a trade barrier. The difference is not always in the text; it is in the capacity to comply, the scientific basis, the consistency of enforcement and the availability of equivalence arrangements.",
      "For a supplier, compliance is a supply-chain problem: veterinary controls, cold chain, traceability, testing, documentation and a buyer who trusts the system. For a government, it is an institutional problem: the credibility of the competent authority.",
    ],
    terms: [
      { term: "SPS measures", meaning: "Sanitary and phytosanitary rules protecting human, animal or plant health." },
      { term: "Equivalence", meaning: "Accepting another country's measures as achieving the same level of protection." },
      { term: "Traceability", meaning: "The ability to follow a product through the supply chain." },
      { term: "Compliance cost", meaning: "The cost of demonstrating and maintaining conformity with a rule." },
    ],
    source: {
      title: "The WTO Agreement on Sanitary and Phytosanitary Measures",
      author: "World Trade Organization",
      year: "1995",
      url: "https://www.wto.org/english/tratop_e/sps_e/spsagr_e.htm",
      note: "Read the core obligations: scientific basis, necessity, equivalence and regionalisation. Then read a critique from a developing-country exporter perspective.",
    },
    check: "A standard is scientifically justified but costs a small exporter 15% of annual revenue to comply. Is it a barrier? Answer from the perspective of the importer, the exporter and the trading system.",
    model: "Standards reduce information asymmetry and risk, but compliance has fixed and recurring costs. Whether a measure is protectionist depends on design, necessity, scientific basis and the capacity to comply.",
    politics: "Standards redistribute market access toward firms and countries with strong institutions. The language of science can obscure that distributional effect.",
    misreading: "A standard is not automatically a protectionist barrier. The analytical question is whether it is necessary, proportionate and accessible — not whether it raises costs.",
  },
  {
    slug: "trade-facilitation",
    n: "09",
    track: "The global economy",
    title: "Trade facilitation",
    question: "Why can a customs form matter more than a tariff?",
    brief: [
      "Trade facilitation is the unglamorous machinery of trade: customs procedures, documentation, border agency coordination, transparency, transit and logistics. The WTO Trade Facilitation Agreement made these issues a formal part of the trading system.",
      "The gains are often larger for small and landlocked economies, where a delay at the border can erase the margin on a shipment. Time matters most for perishable goods, just-in-time production and firms without working capital to absorb delays.",
      "But simplification is not neutral. Digital systems can favour firms with the capability to use them. Informal payments, weak coordination and inconsistent enforcement can persist even after the form is shortened.",
    ],
    terms: [
      { term: "Trade facilitation", meaning: "Simplifying and harmonising the procedures that move goods across borders." },
      { term: "Single window", meaning: "A single interface for submitting trade documents to several agencies." },
      { term: "Transit", meaning: "Moving goods through a country to reach another market." },
      { term: "Release time", meaning: "The time from arrival to clearance of a shipment." },
    ],
    source: {
      title: "WTO Trade Facilitation Agreement",
      author: "World Trade Organization",
      year: "2017",
      url: "https://www.wto.org/english/tratop_e/tradfa_e/tradfa_e.htm",
      note: "Read the measures on transparency, advance rulings, release times and single windows. Then ask which measures require capability, not just a legal change.",
    },
    check: "A border agency digitises its forms, but small exporters still use brokers and pay informal fees. Has trade facilitation happened? Explain.",
    model: "Trade facilitation reduces the time, cost and uncertainty of border procedures. Its effects are heterogeneous: they depend on firm capability, agency coordination and the credibility of implementation.",
    politics: "Reform creates winners and losers inside the state and among intermediaries. Brokers, inspectors and agencies may resist changes that reduce their discretion.",
    misreading: "A shorter form is not the same as a faster border. Implementation, coordination and trust determine whether the measure changes behaviour.",
  },
  {
    slug: "trade-and-power",
    n: "10",
    track: "Political economy",
    title: "Trade and power",
    question: "Is trade a market or a relationship?",
    brief: [
      "Economic models often treat trade as anonymous exchange between price-taking agents. In practice, trade is a relationship between firms, states and intermediaries, shaped by contracts, credit, trust and the ability to enforce rules.",
      "Power enters through market structure, control of bottlenecks, access to finance, control of standards and the ability to set the terms of a contract. A supplier may be formally independent but commercially dependent on one buyer.",
      "This is not a rejection of economics. It is a demand for better microfoundations: who has the information, who bears the risk, who can switch, and who can credibly threaten to exit? Those questions are at the centre of supply-chain research.",
    ],
    terms: [
      { term: "Market power", meaning: "The ability to influence prices or terms of exchange." },
      { term: "Dependence", meaning: "A situation where one party cannot easily switch to another partner." },
      { term: "Rent", meaning: "A return above what a competitive market would provide." },
      { term: "Bottleneck", meaning: "A chokepoint that gives its controller leverage over the chain." },
    ],
    source: {
      title: "Global Political Economy",
      author: "Robert Gilpin",
      year: "2001",
      url: "https://openalex.org/works?search=Gilpin%20Global%20Political%20Economy",
      note: "Use the political-economy frame to ask how markets and states constitute each other. Then test it against a specific supply chain rather than applying it abstractly.",
    },
    check: "A small exporter has one dominant buyer. Is that a market relationship or a power relationship? What evidence would distinguish the two?",
    model: "Exchange is embedded in institutions and relationships. Market power, dependence, information asymmetries and credible exit shape the terms of trade and the distribution of gains.",
    politics: "The analytical move is to ask who can set the rules, who can enforce them, and who bears the risk when they change. That is where power lives.",
    misreading: "Power is not the opposite of economics. It is often exercised through ordinary contracts, prices and standards.",
  },
  {
    slug: "causal-claims",
    n: "11",
    track: "Research craft",
    title: "Causal claims",
    question: "When can a trade pattern be called a cause?",
    brief: [
      "Most empirical claims in trade research are associational before they are causal. Larger economies trade more; countries with a shared language trade more; a new port is followed by more exports. None of these patterns establishes causation without a credible comparison.",
      "The core problem is selection and omitted variables. Countries that sign trade agreements may also be the ones with stronger institutions, better logistics or a political relationship that would have increased trade anyway. A regression coefficient does not solve that by itself.",
      "A thesis needs to be explicit about the identification strategy. Fixed effects, natural experiments, instrumental variables, process tracing and comparative case selection are different answers to the same question: what variation lets me separate the proposed cause from the alternatives?",
    ],
    terms: [
      { term: "Identification strategy", meaning: "The argument for why a study can separate a cause from confounders." },
      { term: "Omitted variable", meaning: "A factor that affects both the supposed cause and the outcome." },
      { term: "Selection bias", meaning: "The sample or case selection is related to the outcome." },
      { term: "Process tracing", meaning: "Tracing the mechanism within a case using evidence and alternative explanations." },
    ],
    source: {
      title: "Mostly Harmless Econometrics",
      author: "Joshua Angrist and Jörn-Steffen Pischke",
      year: "2009",
      url: "https://openalex.org/works?search=Angrist%20Pischke%20Mostly%20Harmless%20Econometrics",
      note: "Read the chapters on regression and causality for the logic, not the proofs. Then write the identification problem for your own question in one paragraph.",
    },
    check: "A new trade agreement is followed by a 20% rise in bilateral trade. Name two alternative explanations and explain what comparison you would need to rule them out.",
    model: "Causal inference requires a counterfactual. The credibility of a claim depends on the variation used, the plausibility of the exclusion restriction and the handling of confounders.",
    politics: "Causal claims are also rhetorical. 'Evidence shows' can hide a fragile identification strategy. A good researcher makes the fragility visible.",
    misreading: "A statistically significant coefficient is not a causal effect. It is an association under a model; the model must be defended.",
  },
  {
    slug: "literature-review",
    n: "12",
    track: "Research craft",
    title: "The literature review is an argument",
    question: "How do I stop summarising papers and start building a case?",
    brief: [
      "A literature review is not a sequence of summaries. It is an argument about what is known, what is contested and what remains unexamined. The reader should be able to see the conversation, not just the bibliography.",
      "Organise by debate, mechanism or method rather than by author. Explain why one study reaches a different conclusion from another: different sample, different period, different measure, different identification strategy, different politics.",
      "The gap is not 'no one has studied this country'. A gap is a specific question that existing work cannot answer with its current concepts, data or method. Your contribution is the smallest defensible version of that gap.",
    ],
    terms: [
      { term: "Synthesis", meaning: "Combining findings into an argument rather than listing them." },
      { term: "Gap", meaning: "A specific limitation in existing knowledge, not merely an unstudied case." },
      { term: "Mechanism", meaning: "The process that connects a cause to an outcome." },
      { term: "Contribution", meaning: "The precise way your work changes or extends the conversation." },
    ],
    source: {
      title: "The Craft of Research",
      author: "Wayne Booth, Gregory Colomb and Joseph Williams",
      year: "2008",
      url: "https://openalex.org/works?search=Booth%20Colomb%20Williams%20The%20Craft%20of%20Research",
      note: "Read the chapters on literature reviews and claims. Then rewrite one paragraph of a draft as a claim, not a summary.",
    },
    check: "Turn this into a gap: 'There is little research on Namibia–Finland trade.' What is missing — a concept, a mechanism, a dataset, a comparison or a method?",
    model: "A review is a synthesis organised around a question. It identifies competing explanations, evaluates the evidence, and states the specific gap the study will address.",
    politics: "What counts as a gap is shaped by the field's priorities and by who has access to data and publishing. Reflexivity about that is part of good scholarship.",
    misreading: "More sources do not make a stronger review. A tight argument with ten well-understood sources beats forty summaries.",
  },
];

export function conceptForDate(date = new Date()): Concept {
  const start = Date.UTC(date.getUTCFullYear(), 0, 1);
  const day = Math.floor((Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) - start) / 86_400_000);
  return CONCEPTS[day % CONCEPTS.length]!;
}

export function conceptBySlug(slug: string): Concept | undefined {
  return CONCEPTS.find((concept) => concept.slug === slug);
}
