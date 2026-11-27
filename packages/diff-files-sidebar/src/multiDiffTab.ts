import * as vscode from 'vscode';

interface MultiDiffTabInput {
	readonly textDiffs: readonly vscode.TabInputTextDiff[];
}

/** Active tab of the active editor group, if there is one. */
export function getActiveTab(): vscode.Tab | undefined {
	return vscode.window.tabGroups.activeTabGroup?.activeTab;
}

/**
 * Whether the tab is a multi-file diff, i.e. the "compare with" / SCM changes
 * editor that lists several files inside one diff editor.
 *
 * `TabInputTextMultiDiff` exists at runtime but is missing from the typings
 * this extension compiles against, so the input is also recognized by shape.
 */
export function isMultiDiffTab(tab: vscode.Tab | undefined): boolean {
	return tab !== undefined && readMultiDiffInput(tab.input) !== undefined;
}

function readMultiDiffInput(input: unknown): MultiDiffTabInput | undefined {
	if (!input || typeof input !== 'object') {
		return undefined;
	}

	const diffs = (input as { textDiffs?: unknown }).textDiffs;
	if (!Array.isArray(diffs) || diffs.length === 0) {
		return undefined;
	}

	const constructor = (vscode as unknown as {
		TabInputTextMultiDiff?: new (...args: never[]) => unknown;
	}).TabInputTextMultiDiff;

	if (typeof constructor === 'function' && input instanceof constructor) {
		return { textDiffs: diffs.filter(isTextDiff) };
	}

	return diffs.every(isTextDiff) ? { textDiffs: diffs } : undefined;
}

function isTextDiff(value: unknown): value is vscode.TabInputTextDiff {
	if (!value || typeof value !== 'object') {
		return false;
	}

	const candidate = value as { original?: unknown; modified?: unknown };
	return candidate.original instanceof vscode.Uri && candidate.modified instanceof vscode.Uri;
}
