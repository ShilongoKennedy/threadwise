import { FIRST_MISSION, type MissionRole } from "../missions";

const ROLE_ORDER: MissionRole[] = ["producer", "buyer", "intermediary"];

export function SimSeatCards({
  saved,
  onStart,
}: {
  saved: Record<MissionRole, boolean>;
  onStart: (seat: MissionRole) => void;
}) {
  return (
    <div className="sim-seat-grid">
      {ROLE_ORDER.map((role, index) => {
        const seat = FIRST_MISSION.seats[role];
        return (
          <button
            key={role}
            type="button"
            className={`sim-seat-card sim-seat-${role}`}
            onClick={() => onStart(role)}
          >
            <span className="sim-seat-kicker">Seat {String(index + 1).padStart(2, "0")}</span>
            <strong>{seat.label}</strong>
            <em>{seat.short}</em>
            <p>{seat.objective}</p>
            <span className="sim-seat-enter">
              {saved[role] ? "Resume mission" : "Take the seat"}
              <i aria-hidden="true">→</i>
            </span>
          </button>
        );
      })}
    </div>
  );
}
