/** Inventory rules for one brooder batch. Planned chicks are never counted as received. */
export type BrooderMovement = {
  kind: "mortality" | "sale" | "transfer";
  quantity: number;
  date: string;
};

export type BrooderArrival = { quantity: number; date: string };

export type BrooderBalance = {
  received: number;
  mortality: number;
  sold: number;
  transferred: number;
  remaining: number;
};

function positiveWholeNumber(value: number): boolean {
  return Number.isSafeInteger(value) && value > 0;
}

function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function calculateBrooderBalance(arrival: BrooderArrival | null, movements: BrooderMovement[]): BrooderBalance {
  if (!arrival) {
    if (movements.length) throw new Error("Record the actual arrival before recording bird movements.");
    return { received: 0, mortality: 0, sold: 0, transferred: 0, remaining: 0 };
  }
  if (!positiveWholeNumber(arrival.quantity) || !validDate(arrival.date)) throw new Error("Enter a valid arrival date and number of chicks.");
  const balance: BrooderBalance = { received: arrival.quantity, mortality: 0, sold: 0, transferred: 0, remaining: arrival.quantity };
  for (const movement of [...movements].sort((a, b) => a.date.localeCompare(b.date))) {
    if (!positiveWholeNumber(movement.quantity) || !validDate(movement.date) || movement.date < arrival.date) {
      throw new Error("Bird movements need a valid quantity and date on or after arrival.");
    }
    if (movement.quantity > balance.remaining) throw new Error("This movement exceeds the number of birds available.");
    if (movement.kind === "mortality") balance.mortality += movement.quantity;
    else if (movement.kind === "sale") balance.sold += movement.quantity;
    else if (movement.kind === "transfer") balance.transferred += movement.quantity;
    else throw new Error("Unknown bird movement.");
    balance.remaining -= movement.quantity;
  }
  return balance;
}
