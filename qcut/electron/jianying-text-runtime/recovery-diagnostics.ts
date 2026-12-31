import type {
	JianyingTextResourceRecoveryFailureReason,
	JianyingTextRuntimeDependencyRole,
	JianyingTextRuntimeDiagnostic,
} from "./jianying-text-runtime-contract.js";

function dependencyLabel({
	role,
}: {
	role: JianyingTextRuntimeDependencyRole;
}) {
	if (role === "animation") return "Motion";
	if (role === "effect-style") return "Styled text appearance";
	if (role === "font") return "Font";
	return "Stickers";
}

export function jianyingTextRecoveryFailureMessage({
	reason,
	resourceId,
	role,
}: {
	reason: JianyingTextResourceRecoveryFailureReason;
	resourceId: string;
	role: JianyingTextRuntimeDependencyRole;
}) {
	const resource = `${dependencyLabel({ role })} ${resourceId}`;
	if (reason === "recovery-disabled") {
		return `${resource} is not in the local cache, and automatic recovery is turned off.`;
	}
	if (reason === "catalog-missing") {
		return `${resource} is not in the local cache, and the JianYing resource catalog has no recoverable record of it.`;
	}
	if (reason === "hash-mismatch") {
		return `Only other versions of ${resource} exist. The exact version the project requires cannot be recovered.`;
	}
	return `${resource} is not in the local JianYing cache.`;
}

export function jianyingTextRecoveryFailureDiagnostic({
	reason,
	resourceId,
	role,
}: {
	reason: JianyingTextResourceRecoveryFailureReason;
	resourceId: string;
	role: JianyingTextRuntimeDependencyRole;
}): JianyingTextRuntimeDiagnostic {
	return {
		code: "resource-recovery-unavailable",
		severity: "warning",
		message: jianyingTextRecoveryFailureMessage({
			reason,
			resourceId,
			role,
		}),
		resourceId,
		recoveryReason: reason,
	};
}
