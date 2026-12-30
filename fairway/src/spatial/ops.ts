export interface MissionOpsNode {
  id: "windhoek" | "walvis" | "rotterdam" | "helsinki";
  name: string;
  cargoMt: number;
  status: string;
  risk: "normal" | "elevated";
  current: boolean;
}

export interface MissionOps {
  nodes: MissionOpsNode[];
  selected?: string | null;
  volumeMt: number;
  onSelect?: (id: MissionOpsNode["id"]) => void;
}
