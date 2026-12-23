import { CountryField, Field, selectClass } from "@/components/company-fields";
import { Input } from "@/components/ui/input";
import { statesOf, useStatesData } from "@/hooks/use-states";

/**
 * SPEC-0017-ADD-003: one address block for the New Company form and the company page, in the
 * order Country, State, City, Postal Code, Address Line 1, Address Line 2. State is a list of the
 * chosen country's states when the country has any, otherwise a text box.
 */
export type AddressValue = { country: string; state: string; city: string; postalCode: string; line1: string; line2: string };

export function AddressFields({ idPrefix, value, onChange, required = false, countryRequired = required, disabled = false, errors = {}, originalCountry }: {
  idPrefix: string;
  value: AddressValue;
  onChange: (next: AddressValue) => void;
  /** Line 1, City and State required (a lead copies them). */
  required?: boolean;
  countryRequired?: boolean;
  disabled?: boolean;
  errors?: Partial<Record<keyof AddressValue, string>>;
  /** A stored free-text country, kept until it is changed (see CountryField). */
  originalCountry?: string;
}) {
  const data = useStatesData();
  const set = (k: keyof AddressValue) => (v: string) => onChange({ ...value, [k]: v });
  const setCountry = (country: string) => {
    // A state that is not one of the new country's states no longer fits: clear it.
    // A typed state is kept when neither country has a list.
    let state = value.state;
    if (data && state) {
      const next = statesOf(data, country);
      const fits = next.length > 0 ? next.includes(state) : !statesOf(data, value.country).includes(state);
      if (!fits) state = "";
    }
    onChange({ ...value, country, state });
  };
  return (
    <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
      <CountryField id={`${idPrefix}-country`} required={countryRequired} disabled={disabled} value={value.country} onChange={setCountry} error={errors.country} original={originalCountry} />
      <StateField id={`${idPrefix}-state`} required={required} disabled={disabled} country={value.country} value={value.state} onChange={set("state")} error={errors.state} states={statesOf(data, value.country)} />
      <Field label="City" htmlFor={`${idPrefix}-city`} error={errors.city}>
        <Input id={`${idPrefix}-city`} required={required} disabled={disabled} value={value.city} onChange={(e) => set("city")(e.target.value)} />
      </Field>
      <Field label="Postal Code" htmlFor={`${idPrefix}-postal`} error={errors.postalCode}>
        <Input id={`${idPrefix}-postal`} disabled={disabled} value={value.postalCode} onChange={(e) => set("postalCode")(e.target.value)} />
      </Field>
      <Field label="Address Line 1" htmlFor={`${idPrefix}-line1`} error={errors.line1}>
        <Input id={`${idPrefix}-line1`} required={required} disabled={disabled} value={value.line1} onChange={(e) => set("line1")(e.target.value)} />
      </Field>
      <Field label="Address Line 2" htmlFor={`${idPrefix}-line2`} error={errors.line2}>
        <Input id={`${idPrefix}-line2`} disabled={disabled} value={value.line2} onChange={(e) => set("line2")(e.target.value)} />
      </Field>
    </div>
  );
}

/** A list of the country's states, keeping a stored value that is not in it; a text box when there is no list. */
export function StateField({ id, country, states, value, onChange, required, disabled, error }: {
  id: string; country: string; states: string[]; value: string; onChange: (v: string) => void; required?: boolean; disabled?: boolean; error?: string;
}) {
  if (states.length === 0) {
    return (
      <Field label="State" htmlFor={id} error={error}>
        <Input id={id} required={required} disabled={disabled} value={value} placeholder={country ? undefined : "Choose the country first"} onChange={(e) => onChange(e.target.value)} />
      </Field>
    );
  }
  const offList = value !== "" && !states.includes(value);
  return (
    <Field label="State" htmlFor={id} error={error}>
      <select id={id} className={selectClass} required={required} disabled={disabled} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Choose a state</option>
        {offList ? <option value={value}>{value} (not in list)</option> : null}
        {states.map((s) => <option key={s} value={s}>{s}</option>)}
      </select>
    </Field>
  );
}
