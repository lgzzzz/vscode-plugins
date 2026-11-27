import * as vscode from 'vscode';
import { getActiveTab, isMultiDiffTab } from './multiDiffTab';

const CONFIG_SECTION = 'diffSidebar';
const ENABLED_SETTING = 'enabled';

const CLOSE_SIDEBAR_COMMAND = 'workbench.action.closeSidebar';
const TOGGLE_SIDEBAR_COMMAND = 'workbench.action.toggleSidebarVisibility';

/** Tab events arrive in bursts; wait for the active tab to settle. */
const EVENT_DEBOUNCE_MS = 50;

export function activate(context: vscode.ExtensionContext): void {
	const output = vscode.window.createOutputChannel('差异页侧栏');
	const controller = new AutoSideBarController(output);

	context.subscriptions.push(controller, output, controller.start());

	output.appendLine(`[激活] VS Code ${vscode.version}`);
}

export function deactivate(): void {
	// Everything is disposed through the extension context.
}

/**
 * Collapses the primary side bar while a multi-file diff is the active tab and
 * shows it again once the user returns to any other tab.
 *
 * Both transitions are driven by commands that never depend on the current
 * side bar visibility: hiding is a plain "close", and showing collapses first
 * and then toggles, which always ends with a visible side bar. VS Code does
 * not expose the side bar visibility, and it only persists layout state about
 * once a minute, so reading the persisted state would make the decision lag
 * behind and seem random.
 */
class AutoSideBarController implements vscode.Disposable {
	private readonly disposables: vscode.Disposable[] = [];
	private timer: ReturnType<typeof setTimeout> | undefined;
	private chain: Promise<void> = Promise.resolve();
	private disposed = false;
	private enabled = isEnabled();
	private inMultiDiff = false;
	private collapsedForDiff = false;

	constructor(private readonly output: vscode.OutputChannel) {
	}

	/** Registers the listeners and runs the first check. */
	public start(): vscode.Disposable {
		this.disposables.push(
			vscode.window.tabGroups.onDidChangeTabs(() => this.schedule()),
			vscode.window.tabGroups.onDidChangeTabGroups(() => this.schedule()),
			// Custom editors such as the multi-diff do not fire this event,
			// but leaving one for a text tab does.
			vscode.window.onDidChangeActiveTextEditor(() => this.schedule()),
			vscode.workspace.onDidChangeConfiguration(event => {
				if (!event.affectsConfiguration(CONFIG_SECTION)) {
					return;
				}
				this.enabled = isEnabled();
				this.output.appendLine(`[设置] 自动收起侧栏已${this.enabled ? '启用' : '停用'}`);
				this.schedule(0);
			})
		);

		// A restored window may already show a multi-file diff.
		this.schedule(0);

		return this;
	}

	public dispose(): void {
		this.disposed = true;
		this.cancelTimer();

		for (const disposable of this.disposables) {
			disposable.dispose();
		}
		this.disposables.length = 0;
	}

	private schedule(delay = EVENT_DEBOUNCE_MS): void {
		if (this.disposed) {
			return;
		}

		this.cancelTimer();
		this.timer = setTimeout(() => {
			this.timer = undefined;
			this.chain = this.chain
				.then(() => this.evaluate())
				.catch((error: unknown) => this.output.appendLine(`[错误] ${describeError(error)}`));
		}, delay);
	}

	private cancelTimer(): void {
		if (this.timer === undefined) {
			return;
		}

		clearTimeout(this.timer);
		this.timer = undefined;
	}

	private async evaluate(): Promise<void> {
		if (this.disposed) {
			return;
		}

		const inMultiDiff = isMultiDiffTab(getActiveTab());

		if (!this.enabled) {
			this.inMultiDiff = inMultiDiff;
			if (this.collapsedForDiff) {
				this.collapsedForDiff = false;
				await this.showSideBar('自动收起已停用');
			}
			return;
		}

		if (inMultiDiff) {
			if (!this.inMultiDiff) {
				this.inMultiDiff = true;
				await this.collapseSideBar();
			}
			return;
		}

		if (!this.inMultiDiff) {
			return;
		}

		this.inMultiDiff = false;
		if (this.collapsedForDiff) {
			this.collapsedForDiff = false;
			await this.showSideBar('已切回其他标签页');
		}
	}

	private async collapseSideBar(): Promise<void> {
		try {
			await vscode.commands.executeCommand(CLOSE_SIDEBAR_COMMAND);
			this.collapsedForDiff = true;
			this.output.appendLine('[收起] 已切换到多文件差异：已收起左侧主侧栏');
		} catch (error) {
			this.output.appendLine(`[收起] 收起失败：${describeError(error)}`);
		}
	}

	private async showSideBar(reason: string): Promise<void> {
		try {
			// Closing first puts the side bar into a known state, so the toggle
			// that follows always shows it. Neither command moves focus into the
			// side bar, and an already hidden side bar ignores the close.
			await vscode.commands.executeCommand(CLOSE_SIDEBAR_COMMAND);
			await vscode.commands.executeCommand(TOGGLE_SIDEBAR_COMMAND);
			this.output.appendLine(`[恢复] ${reason}：已显示左侧主侧栏`);
		} catch (error) {
			this.output.appendLine(`[恢复] 显示失败：${describeError(error)}`);
		}
	}
}

function isEnabled(): boolean {
	return vscode.workspace.getConfiguration(CONFIG_SECTION).get<boolean>(ENABLED_SETTING, true);
}

function describeError(error: unknown): string {
	return error instanceof Error ? error.message : String(error);
}
