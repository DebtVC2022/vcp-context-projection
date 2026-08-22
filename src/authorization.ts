import {
  combinationHash,
  verifyCombinationCertificate,
  type CertificationCombination,
  type CombinationCertificate,
} from "./certification.js";
import {
  policyHash,
  validatePolicyPack,
  verifyPolicySignatures,
  type PolicyPack,
  type PolicyTrustRoot,
} from "./policy.js";
import type { RiskLevel } from "./protocol.js";

export type AuthorizationErrorCode =
  | "INVALID_AUTHORIZATION"
  | "INVALID_CERTIFICATE"
  | "INVALID_COMBINATION"
  | "INVALID_POLICY";

export class AuthorizationError extends Error {
  readonly code: AuthorizationErrorCode;

  constructor(code: AuthorizationErrorCode, message: string) {
    super(message);
    this.name = "AuthorizationError";
    this.code = code;
  }
}

export interface ProjectionAuthorizationInput {
  deploymentId: string;
  policy: PolicyPack;
  knownCriticalExtensions: string[];
  policyTrustRoots: PolicyTrustRoot[];
  policySignatureThreshold: number;
  combination: CertificationCombination;
  certificate: CombinationCertificate;
  certificateTrustRoots: PolicyTrustRoot[];
  certificateSignatureThreshold: number;
}

export interface ProjectionAuthorizationClaims {
  deploymentId: string;
  policyHash: string;
  combinationHash: string;
  certificateId: string;
  maximumHardBudget: number;
  enabledRiskLevels: RiskLevel[];
  enabledOperators: string[];
  enabledOperatorVersions: string[];
  certifiedOperatorVersions: string[];
  knownCriticalExtensions: string[];
}

const authorizationClaimsByObject = new WeakMap<
  ProjectionAuthorization,
  ProjectionAuthorizationClaims
>();
const constructionToken = Symbol("ProjectionAuthorization");

export class ProjectionAuthorization {
  constructor(token: symbol) {
    if (token !== constructionToken) {
      throw new AuthorizationError(
        "INVALID_AUTHORIZATION",
        "ProjectionAuthorization can only be issued by authorizeProjection().",
      );
    }
  }
}

function compareText(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

function sortedUnique<T extends string>(values: T[]): T[] {
  return [...new Set(values)].sort(compareText);
}

function sameStringSet(left: string[], right: string[]): boolean {
  const normalizedLeft = sortedUnique(left);
  const normalizedRight = sortedUnique(right);
  return (
    normalizedLeft.length === normalizedRight.length &&
    normalizedLeft.every((value, index) => value === normalizedRight[index])
  );
}

function cloneClaims(
  claims: ProjectionAuthorizationClaims,
): ProjectionAuthorizationClaims {
  return {
    ...claims,
    enabledRiskLevels: [...claims.enabledRiskLevels],
    enabledOperators: [...claims.enabledOperators],
    enabledOperatorVersions: [...claims.enabledOperatorVersions],
    certifiedOperatorVersions: [...claims.certifiedOperatorVersions],
    knownCriticalExtensions: [...claims.knownCriticalExtensions],
  };
}

export function authorizeProjection(
  input: ProjectionAuthorizationInput,
): ProjectionAuthorization {
  const policyValidation = validatePolicyPack(
    input.policy,
    input.knownCriticalExtensions,
  );
  if (!policyValidation.valid) {
    throw new AuthorizationError(
      "INVALID_POLICY",
      policyValidation.errors.join("; "),
    );
  }
  const policySignatures = verifyPolicySignatures(
    input.policy,
    input.policyTrustRoots,
    input.policySignatureThreshold,
  );
  if (!policySignatures.valid) {
    throw new AuthorizationError("INVALID_POLICY", policySignatures.reason);
  }

  const computedPolicyHash = policyHash(input.policy);
  if (
    input.combination.policyHash !== computedPolicyHash ||
    input.certificate.policyHash !== computedPolicyHash
  ) {
    throw new AuthorizationError(
      "INVALID_COMBINATION",
      "Certification combination does not bind the validated PolicyPack.",
    );
  }
  let computedCombinationHash: string;
  try {
    computedCombinationHash = combinationHash(input.combination);
  } catch (error) {
    throw new AuthorizationError(
      "INVALID_COMBINATION",
      error instanceof Error ? error.message : "Invalid combination.",
    );
  }
  const certificateVerification = verifyCombinationCertificate(
    input.certificate,
    input.certificateTrustRoots,
    input.certificateSignatureThreshold,
    {
      deploymentId: input.deploymentId,
      combinationHash: computedCombinationHash,
    },
  );
  if (!certificateVerification.valid) {
    throw new AuthorizationError(
      "INVALID_CERTIFICATE",
      certificateVerification.reason,
    );
  }
  const certifiedOperators = new Set(input.combination.operatorVersions);
  const uncertifiedPolicyOperators = input.policy.enabledOperatorVersions.filter(
    (binding) => !certifiedOperators.has(binding),
  );
  if (uncertifiedPolicyOperators.length > 0) {
    throw new AuthorizationError(
      "INVALID_COMBINATION",
      "Policy enables operator versions outside certification: " +
        uncertifiedPolicyOperators.sort(compareText).join(", "),
    );
  }
  if (
    !sameStringSet(
      input.policy.criticalExtensionHandlerVersions,
      input.combination.extensionHandlerVersions,
    )
  ) {
    throw new AuthorizationError(
      "INVALID_COMBINATION",
      "Certified extension handlers do not exactly match the signed PolicyPack.",
    );
  }
  const authorization = new ProjectionAuthorization(constructionToken);
  authorizationClaimsByObject.set(authorization, {
    deploymentId: input.deploymentId,
    policyHash: computedPolicyHash,
    combinationHash: computedCombinationHash,
    certificateId: input.certificate.certificateId,
    maximumHardBudget: input.policy.maximumHardBudget,
    enabledRiskLevels: sortedUnique(input.policy.enabledRiskLevels),
    enabledOperators: sortedUnique(input.policy.enabledOperators),
    enabledOperatorVersions: sortedUnique(
      input.policy.enabledOperatorVersions,
    ),
    certifiedOperatorVersions: sortedUnique(
      input.combination.operatorVersions,
    ),
    knownCriticalExtensions: sortedUnique(
      input.policy.criticalExtensions,
    ),
  });
  return Object.freeze(authorization);
}

export function authorizationClaims(
  authorization: ProjectionAuthorization,
): ProjectionAuthorizationClaims {
  const claims = authorizationClaimsByObject.get(authorization);
  if (claims === undefined) {
    throw new AuthorizationError(
      "INVALID_AUTHORIZATION",
      "Projection authorization was not issued by this SDK instance.",
    );
  }
  return cloneClaims(claims);
}
