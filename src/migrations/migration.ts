/** A one-time change of the user's data, see ADR 0015. */
export interface Migration {
	/** Stored once applied, so it must never change. */
	id: string;
	name: string;
	description: string;
	/** What would change now. Writes nothing. */
	plan(): Promise<Change[]>;
	/** Writes one change of the plan. Throws if that fails. */
	write(change: Change): Promise<void>;
}

export interface Change {
	path: string;
	/** What happens to the file, shown by the dry run. */
	summary: string;
}
