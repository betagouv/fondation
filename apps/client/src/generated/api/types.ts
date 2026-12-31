/* oxlint-disable */
// this file is auto-generated
//
// Licensed under the Apache License, Version 2.0
//

export type ClientOptions = {
    baseUrl: string;
};

export type LoginDto = {
    email: string;
    password: string;
};

export type DetailedUserResponseDto = {
    canListDeactivatedMembres: boolean;
    canManageApiClients: boolean;
    canManageMagistratEmails: boolean;
    canManageTechnicalAccounts: boolean;
    displayedRole: {
        id: 'SECRETAIRE_GENERAL' | 'SECRETAIRE_GENERAL_ADJOINT' | 'AGENT_DU_POLE_NOMINATION' | 'PRESIDENT_SIEGE' | 'PRESIDENT_SUPPLEANT_SIEGE' | 'PRESIDENT_PARQUET' | 'PRESIDENT_SUPPLEANT_PARQUET' | 'MEMBRE_PARQUET' | 'MEMBRE_SIEGE' | 'MEMBRE_COMMUN';
        label: string;
        group: 'PRESIDENCY' | 'MEMBRE' | 'SECRETARIAT';
    };
    email: string;
    firstName: string;
    fonctionAuCsm: 'PRESIDENT_SIEGE' | 'PRESIDENT_PARQUET' | 'PRESIDENT_SUPPLEANT_SIEGE' | 'PRESIDENT_SUPPLEANT_PARQUET' | 'SECRETAIRE_GENERAL' | 'SECRETAIRE_GENERAL_ADJOINT' | 'AGENT_DU_POLE_NOMINATION' | null;
    formation: 'SIEGE' | 'PARQUET' | null;
    gender: 'FEMALE' | 'MALE';
    hasUnreadNews: boolean;
    isAdmin: boolean;
    isImpersonated: boolean;
    lastName: string;
    passwordChange: 'ALLOWED' | 'IMPERSONATED';
    role: 'MEMBRE_DU_SIEGE' | 'MEMBRE_DU_PARQUET' | 'MEMBRE_COMMUN' | 'SECRETARIAT_GENERAL';
    titre: string | null;
    userId: string;
};

export type ChangePasswordDto = {
    currentPassword: string;
    newPassword: string;
};

export type CreatedImpersonationDto = {
    id: string;
};

export type ListedOpenIdProvidersDto = {
    items: Array<string>;
};

export type PreparedOpenIdRequestDto = {
    url: string;
};

export type ListedNewsEditionsDto = {
    currentPageIndex: number;
    items: Array<{
        previousEdition: {
            publishedOn: {
                day: number;
                month: number;
                year: number;
            };
        } | null;
        publishedOn: {
            day: number;
            month: number;
            year: number;
        };
        sections: Array<{
            category: {
                id: 'FEATURE' | 'IMPROVEMENT' | 'FIX';
                label: string;
            };
            news: Array<{
                help: boolean;
                id: string;
                route: string | null;
                screenshot: {
                    alt: string;
                    url: string;
                } | null;
                text: string;
            }>;
        }>;
    }>;
    links?: {
        next?: string;
        previous?: string;
    };
    nextPageIndex?: number;
    previousPageIndex?: number;
    totalCount: number;
};

export type AuthenticateApiClientDto = {
    client_id: string;
    client_secret: string;
    grant_type: 'client_credentials';
};

export type AuthenticatedApiClientDto = {
    /**
     * Sent as `Authorization: Bearer <access_token>`
     */
    access_token: string;
    /**
     * Seconds before the token stops working
     */
    expires_in: number;
    token_type: 'Bearer';
};

export type AuthenticateApiClientRefusedDto = {
    /**
     * - `invalid_request` (400): a parameter is missing
     * - `unsupported_grant_type` (400): the grant is not `client_credentials`
     * - `invalid_client` (401): unknown or revoked identifier, or wrong secret
     * - `access_denied` (403): the request does not come from an allowed IP
     * - `slow_down` (429): too many requests within the minute, `Retry-After` tells how many seconds to wait
     */
    error: 'invalid_request' | 'unsupported_grant_type' | 'invalid_client' | 'access_denied' | 'slow_down';
};

export type ListedApiClientsDto = {
    items: Array<{
        allowedIps: Array<{
            ip: string;
        }>;
        authLimitPerMinute: number;
        canEndSecretRotation: boolean;
        canRevoke: boolean;
        canRotateSecret: boolean;
        canUpdate: boolean;
        id: string;
        lastTokenIssuedAt: string | null;
        name: string;
        scopes: Array<{
            limitPerMinute: number;
            scope: {
                id: string;
                /**
                 * Names the scope where room is short, as in a table
                 */
                shortLabel: string;
            };
        }>;
        status: {
            value: 'ACTIVE';
        } | {
            /**
             * The replaced secret is refused from then
             */
            until: string;
            value: 'ROTATING';
        } | {
            since: string;
            value: 'REVOKED';
        };
    }>;
    /**
     * The bounds of a limit, for the authentication as for a scope
     */
    limitPerMinute: {
        max: number;
        min: number;
    };
    /**
     * The scopes a client may be given, each opening one or more routes
     */
    scopes: Array<{
        /**
         * The limit a client gets when the scope is opened to it
         */
        defaultLimitPerMinute: number;
        id: 'magistrats:identification' | 'magistrats:status' | 'appels-a-candidatures:read' | 'candidatures:write';
        label: string;
        /**
         * The routes the scope opens, sorted by path then method
         */
        routes: Array<{
            method: string;
            path: string;
        }>;
        /**
         * Names the scope where room is short, as in a table
         */
        shortLabel: string;
    }>;
    /**
     * How many days the replaced secret may stay valid after a rotation
     */
    secretRotationDays: {
        default: number;
        max: number;
    };
};

export type CreateApiClientDto = {
    allowedIps: Array<{
        ip: string;
    }>;
    name: string;
    scopes: Array<{
        id: 'magistrats:identification' | 'magistrats:status' | 'appels-a-candidatures:read' | 'candidatures:write';
    }>;
};

export type CreatedApiClientDto = {
    /**
     * The `client_id` handed to the partner
     */
    id: string;
    /**
     * Shown this once: Fondation keeps its hash only
     */
    secret: string;
};

export type ListedApiClientChangesDto = {
    items: Array<{
        change: {
            id: 'CREATED' | 'UPDATED' | 'SECRET_ROTATION_STARTED' | 'SECRET_ROTATION_ENDED' | 'REVOKED';
            label: string;
        };
        changedAt: string;
        changedBy: {
            id: string;
            name: string;
        };
        /**
         * Only when a rotation starts: when the replaced secret stops working if nobody ends the rotation
         */
        previousSecretValidUntil: string | null;
    }>;
};

export type UpdateApiClientDto = {
    /**
     * Without any, the client is refused from everywhere
     */
    allowedIps: Array<{
        ip: string;
    }>;
    authLimitPerMinute: number;
    scopes: Array<{
        id: 'magistrats:identification' | 'magistrats:status' | 'appels-a-candidatures:read' | 'candidatures:write';
        limitPerMinute: number;
    }>;
};

export type RotateApiClientSecretDto = {
    /**
     * How long the replaced secret stays valid, 7 days by default
     */
    days?: number;
};

export type RotatedApiClientSecretDto = {
    previousSecretValidUntil: string;
    /**
     * Shown this once, like the first one
     */
    secret: string;
};

export type ListedMembreSessionRapportsDto = {
    items: Array<{
        name: string;
        number: number | null;
        propositionId: string;
        rapport: {
            id: string;
            state: 'EN_COURS' | 'NOUVEAU' | 'PRET_A_SOUTENIR' | 'SOUTENU';
        };
    }>;
};

export type FoundPropositionMembresRapportDto = {
    rapport: {
        id: string;
        state: 'EN_COURS' | 'NOUVEAU' | 'PRET_A_SOUTENIR' | 'SOUTENU';
    } | null;
};

export type AttachRapportFileDto = {
    files: Array<Blob | File>;
};

export type AttachScreenshotsDto = {
    files: Array<Blob | File>;
};

export type AttachedScreenshotsDto = {
    items: Array<{
        id: string;
        name: string;
        url: string;
    }>;
};

export type GeneratedRapportAttachmentUrlDto = {
    id: string;
    name: string;
    url: string;
};

export type DetailedRapportDto = {
    comment: string | null;
    id: string;
    lockedReason: 'CLOSED_SESSION' | 'IMPERSONATION' | null;
    propositionId: string;
    sessionId: string;
    state: 'EN_COURS' | 'NOUVEAU' | 'PRET_A_SOUTENIR' | 'SOUTENU';
    screenshots: Array<{
        id: string;
        name: string;
        url: string;
        usage: 'EMBEDDED_SCREENSHOT';
    }>;
    attachments: Array<{
        addedAt: string;
        addedBy: {
            id: string;
            name: string;
        } | null;
        id: string;
        name: string;
        size: number | null;
        usage: 'ATTACHMENT';
    }>;
    /**
     * null when the user reads the rapport without opening its attachments
     */
    attachmentsVisibility: 'PRIVATE' | 'VISIBLE' | null;
};

export type UpdateRapportDto = {
    comment?: string;
    status?: 'EN_COURS' | 'NOUVEAU' | 'PRET_A_SOUTENIR' | 'SOUTENU';
};

export type ListedArchivedSessionsDto = {
    currentPageIndex: number;
    items: Array<{
        archivedAt: string;
        date: {
            day: number;
            month: number;
            year: number;
        };
        formation: 'SIEGE' | 'PARQUET';
        id: string;
        name: string;
        proposingAuthority: {
            id: 'GARDE_DES_SCEAUX';
            label: string;
        };
        typeDeSaisine: {
            id: 'TRANSPARENCE_GDS';
            label: string;
        };
    }>;
    links?: {
        next?: string;
        previous?: string;
    };
    nextPageIndex?: number;
    previousPageIndex?: number;
    totalCount: number;
};

export type ListedMembreSessionsDto = {
    items: Array<{
        assignedPropositionCount: number;
        date: {
            day: number;
            month: number;
            year: number;
        };
        formation: 'SIEGE' | 'PARQUET';
        id: string;
        isAffected: boolean;
        name: string;
        propositionCount: number;
        rapportCounts: {
            EN_COURS: number;
            NOUVEAU: number;
            PRET_A_SOUTENIR: number;
            SOUTENU: number;
        };
    }>;
};

export type WritePropositionMembreMemoDto = {
    memo: string;
};

export type ListedSessionsDto = {
    currentPageIndex: number;
    items: Array<{
        date: {
            day: number;
            month: number;
            year: number;
        };
        dueDate: {
            day: number;
            month: number;
            year: number;
        } | null;
        formation: 'SIEGE' | 'PARQUET';
        id: string;
        name: string;
        status: 'TO_VALIDATE' | 'READY' | 'RESTITUE';
        typeDeSaisine: 'TRANSPARENCE_GDS';
    }>;
    links?: {
        next?: string;
        previous?: string;
    };
    nextPageIndex?: number;
    previousPageIndex?: number;
    totalCount: number;
};

export type CountUsersNewSessionsDto = {
    count: number;
};

export type DetailedSessionCommentDto = {
    comment: string | null;
    lastChange: {
        at: string;
        by: {
            id: string;
            name: string;
        } | null;
    } | null;
};

export type WriteSessionCommentDto = {
    comment: string;
};

export type ImportSessionFromLodamXlsxDto = {
    file: Blob | File;
    form: {
        date: string;
        dueDate?: string | null;
        formation: 'SIEGE' | 'PARQUET';
        name: string;
        observationClosingDate: string;
        posteStartDate?: string | null;
    };
};

export type CreatedSessionDto = {
    id: string;
};

export type AffectRapporteursDto = {
    items: Array<{
        propositionId: string;
        rapporteurIds: Array<string>;
    }>;
};

export type UpdatePropositionsPrioritesDto = {
    items: Array<{
        priorites: Array<'ETOILE' | 'OUTRE_MER' | 'PROFILE'>;
        propositionId: string;
    }>;
};

export type DetailedAuditionsPublicationDto = {
    lastPublished: {
        at: string;
        by: {
            id: string;
            name: string;
        } | null;
    } | null;
    status: 'NEVER_PUBLISHED' | 'NOTHING_TO_PUBLISH' | 'PUBLISHED' | 'UNPUBLISHED_CHANGES';
};

export type CountedSessionAuditionsDto = {
    scheduled: number;
    toSchedule: number;
};

export type ListedSessionAuditionsDto = {
    currentPageIndex: number;
    items: Array<{
        audition: {
            date: {
                day: number;
                month: number;
                year: number;
            };
            time: {
                hours: number;
                minutes: number;
                seconds: number;
            };
        } | null;
        contact: {
            email: string | null;
            phoneNumber: {
                label: string | null;
                number: string;
            } | null;
        } | null;
        id: string;
        magistrat: {
            currentPoste: string | null;
            id: string | null;
            name: string;
        };
        propositions: Array<{
            label: string;
            observationId: string | null;
            propositionId: string;
        }>;
        rapporteurs: Array<{
            firstName: string;
            id: string;
            lastName: string;
        }>;
        role: 'OBSERVANT' | 'PROPOSED';
    }>;
    links?: {
        next?: string;
        previous?: string;
    };
    nextPageIndex?: number;
    previousPageIndex?: number;
    totalCount: number;
};

export type PaginatedPropositions = {
    currentPageIndex: number;
    items: Array<{
        auditionDate: {
            day: number;
            month: number;
            year: number;
        } | null;
        auditionRequired: boolean;
        auditionRequirement: 'POSTE' | 'SECRETARIAT' | null;
        auditionTime: {
            hours: number;
            minutes: number;
            seconds: number;
        } | null;
        canScheduleAudition: boolean;
        /**
         * updating the membres déportés, defining the issue, affecting rapporteurs and priorités, updating the missing evaluation or the attachments, hiding the juridiction sheet alert
         */
        canUpdate: boolean;
        comment: string | null;
        commentLastChange: {
            at: string;
            by: {
                id: string;
                name: string;
            } | null;
        } | null;
        content: {
            dateDeNaissance: {
                day: number;
                month: number;
                year: number;
            } | null;
            dateEchéance: {
                day: number;
                month: number;
                year: number;
            } | null;
            datePassageAuGrade: {
                day: number;
                month: number;
                year: number;
            } | null;
            datePriseDeFonctionPosteActuel: {
                day: number;
                month: number;
                year: number;
            } | null;
            detectedMagistratId: string | null;
            grade: 'G1' | 'G2' | 'G3' | 'G3sup' | 'HH' | 'I' | 'II' | 'MH' | null;
            gradeCible: 'G1' | 'G2' | 'G3' | 'G3sup' | 'HH' | 'I' | 'II' | 'MH';
            historique: string | null;
            informationCarrière: string | null;
            issue: {
                comment: string | null;
                value: 'AVIS_CONFORME_OU_FAVORABLE' | 'AVIS_NON_CONFORME_OU_DEFAVORABLE' | 'SURSIS_A_STATUER' | 'RETRAIT' | 'DESISTEMENT' | 'ATTENTE_COMPLEMENT_DSJ';
            } | null;
            juridictions: {
                current: {
                    id: string;
                    label: string | null;
                } | null;
                targeted: {
                    id: string;
                    label: string | null;
                } | null;
            };
            nomMagistrat: string;
            numeroDeProposition: number | null;
            observantsAnnonces: Array<string> | null;
            posteActuel: string | null;
            posteCible: string | null;
            rang: string | null;
            /**
             * always 2
             */
            version: number;
            lockedReason: 'ARCHIVED_SESSION' | 'RESTITUE' | null;
            status: {
                dates: Array<{
                    day: number;
                    month: number;
                    year: number;
                }>;
                value: 'A_RESTITUER' | 'DSJ_PLANNED' | 'DSJ_RESTITUE';
            };
        };
        /**
         * the membres of the session formation, deactivated ones included, who excluded the current or the targeted juridiction; empty outside the secretariat
         */
        excludedJuridictionConflicts: Array<{
            juridiction: {
                id: string;
                label: string | null;
            };
            membre: {
                firstName: string;
                id: string;
                lastName: string;
            };
        }>;
        expectedRapporteursCount: number | null;
        hasAttachment: boolean;
        id: string;
        isArchived: boolean;
        /**
         * the secretariat is asked for a juridiction sheet: the targeted poste requires one, none is attached and the alert is not hidden
         */
        juridictionSheetRequired: boolean;
        /**
         * in protocol order
         */
        membresDeportes: Array<{
            firstName: string;
            id: string;
            lastName: string;
        }>;
        /**
         * null when the user keeps no personal notes on this file
         */
        memo: {
            visibility: 'PRIVATE';
        } | {
            value: string | null;
            visibility: 'VISIBLE';
        } | null;
        missingEvaluation: boolean;
        missingEvaluationComment: string | null;
        nonAffectableMembres: Array<{
            id: string;
            reason: 'DEPORTE' | 'EXCLUDED_MAGISTRAT';
        }>;
        /**
         * empty when the user cannot update the membres déportés on this file
         */
        nonDeportableMembres: Array<{
            id: string;
            reason: 'RAPPORTEUR';
        }>;
        observations: Array<{
            audition: {
                date: {
                    day: number;
                    month: number;
                    year: number;
                };
                time: {
                    hours: number;
                    minutes: number;
                    seconds: number;
                };
            } | null;
            date: {
                day: number;
                month: number;
                year: number;
            };
            followUp: 'REFERENCE' | 'ALERT' | 'INTERESTING' | null;
            hasDescription: boolean;
            hasUserComment: boolean;
            id: string;
            magistrat: {
                id: string;
                name: string;
            };
        }>;
        priorites: Array<'ETOILE' | 'OUTRE_MER' | 'PROFILE'>;
        rapporteurs: Array<{
            firstName: string;
            id: string;
            lastName: string;
        }>;
        /**
         * the rapporteurs in place who keep the file despite a warning, for the secretariat only
         */
        rapporteurWarnings: Array<{
            id: string;
            reason: 'EXCLUDED_MAGISTRAT';
        }>;
        synthese: {
            canRead: boolean;
            canWrite: boolean;
            id: string;
            /**
             * null when the synthèse is not shared with the user
             */
            visibility: 'PRIVATE' | 'VISIBLE' | null;
        } | null;
    }>;
    links?: {
        next?: string;
        previous?: string;
    };
    nextPageIndex?: number;
    previousPageIndex?: number;
    totalCount: number;
};

export type DetailedAffectationHistoryDto = {
    lastPublished: {
        at: string;
        by: {
            id: string;
            name: string;
        } | null;
        version: number;
    } | null;
    pending: {
        openedAt: string;
        openedBy: {
            id: string;
            name: string;
        } | null;
        version: number;
    } | null;
    status: 'NEVER_PUBLISHED' | 'NOTHING_TO_PUBLISH' | 'PUBLISHED' | 'UNPUBLISHED_CHANGES';
};

export type CountedUnaffectedPropositionsDto = {
    count: number;
};

export type PropositionsStatusCountDto = {
    inProgress: number;
    missingEvaluation: number;
    missingEvaluationWithComment: number;
    total: number;
    unaffected: number;
    withIssue: number;
};

export type ListedCurrentlyAffectedRapporteursDto = {
    items: Array<{
        firstName: string;
        id: string;
        lastName: string;
    }>;
};

export type AutoAffectationDto = {
    excludedMembreIds?: Array<string>;
    propositionIds?: Array<string>;
};

export type UpdateCommentDto = {
    comment: string | null;
};

export type UpdateMissingEvaluationDto = {
    missingEvaluation: boolean;
};

export type UpdateMissingEvaluationCommentDto = {
    comment: string | null;
};

export type UpdateMembresDeportesDto = {
    membreIds: Array<string>;
};

export type UpdatedMembresDeportesDto = {
    /**
     * in protocol order
     */
    membresDeportes: Array<{
        firstName: string;
        id: string;
        lastName: string;
    }>;
};

export type UpdatePropositionsMembresDeportesDto = {
    items: Array<{
        membreIds: Array<string>;
        propositionId: string;
    }>;
};

export type DetailedPropositionAuditionHistoryDto = {
    scheduled: {
        at: string;
        by: {
            id: string;
            name: string;
        } | null;
    } | null;
};

export type UpdateAuditionRequestDto = {
    requested: boolean;
};

export type UpdateAuditionDateDto = {
    auditionDate: {
        day: number;
        month: number;
        year: number;
    } | null;
    auditionTime: {
        hours: number;
        minutes?: number;
        seconds?: number;
    } | null;
};

export type DefineIssuePropositionsDto = {
    issue: 'AVIS_CONFORME_OU_FAVORABLE' | 'AVIS_NON_CONFORME_OU_DEFAVORABLE' | 'SURSIS_A_STATUER' | 'RETRAIT' | 'DESISTEMENT' | 'ATTENTE_COMPLEMENT_DSJ' | null;
    items: Array<{
        comment: string | null;
        propositionId: string;
    }>;
};

export type DefineIssuePropositionDto = {
    comment: string | null;
    issue: 'AVIS_CONFORME_OU_FAVORABLE' | 'AVIS_NON_CONFORME_OU_DEFAVORABLE' | 'SURSIS_A_STATUER' | 'RETRAIT' | 'DESISTEMENT' | 'ATTENTE_COMPLEMENT_DSJ' | null;
};

export type UploadSessionAttachmentsDto = {
    files?: Array<Blob | File>;
};

export type RenameAttachmentDto = {
    /**
     * the new name, without extension: the file keeps the one it was added with
     */
    name: string;
};

export type ListedSessionAttachmentDto = {
    items: Array<{
        addedAt: string;
        addedBy: {
            id: string;
            name: string;
        } | null;
        id: string;
        name: string;
        size: number | null;
    }>;
};

export type DetailedSessionAttachmentDto = {
    id: string;
    name: string;
    url: string;
};

export type UploadPropositionAttachmentsDto = {
    files?: Array<Blob | File>;
    form: {
        type: 'AUTRE' | 'FICHE_DE_JURIDICTION' | 'NOTE_INTENTION';
    };
};

export type ListedPropositionAttachmentDto = {
    /**
     * adding, renaming or detaching the files: a locked proposition takes none, unlike its synthèse
     */
    canManageAttachments: boolean;
    items: Array<{
        addedAt: string;
        addedBy: {
            id: string;
            name: string;
        } | null;
        id: string;
        name: string;
        size: number | null;
        type: 'AUTRE' | 'FICHE_DE_JURIDICTION' | 'NOTE_INTENTION';
    }>;
};

export type DetailedPropositionAttachmentDto = {
    id: string;
    name: string;
    url: string;
};

export type DetailedPropositionDto = {
    auditionDate: {
        day: number;
        month: number;
        year: number;
    } | null;
    auditionRequired: boolean;
    auditionRequirement: 'POSTE' | 'SECRETARIAT' | null;
    auditionTime: {
        hours: number;
        minutes: number;
        seconds: number;
    } | null;
    canScheduleAudition: boolean;
    /**
     * updating the membres déportés, defining the issue, affecting rapporteurs and priorités, updating the missing evaluation or the attachments, hiding the juridiction sheet alert
     */
    canUpdate: boolean;
    comment: string | null;
    commentLastChange: {
        at: string;
        by: {
            id: string;
            name: string;
        } | null;
    } | null;
    content: {
        dateDeNaissance: {
            day: number;
            month: number;
            year: number;
        } | null;
        dateEchéance: {
            day: number;
            month: number;
            year: number;
        } | null;
        datePassageAuGrade: {
            day: number;
            month: number;
            year: number;
        } | null;
        datePriseDeFonctionPosteActuel: {
            day: number;
            month: number;
            year: number;
        } | null;
        detectedMagistratId: string | null;
        grade: 'G1' | 'G2' | 'G3' | 'G3sup' | 'HH' | 'I' | 'II' | 'MH' | null;
        gradeCible: 'G1' | 'G2' | 'G3' | 'G3sup' | 'HH' | 'I' | 'II' | 'MH';
        historique: string | null;
        informationCarrière: string | null;
        issue: {
            comment: string | null;
            value: 'AVIS_CONFORME_OU_FAVORABLE' | 'AVIS_NON_CONFORME_OU_DEFAVORABLE' | 'SURSIS_A_STATUER' | 'RETRAIT' | 'DESISTEMENT' | 'ATTENTE_COMPLEMENT_DSJ';
        } | null;
        juridictions: {
            current: {
                id: string;
                label: string | null;
            } | null;
            targeted: {
                id: string;
                label: string | null;
            } | null;
        };
        nomMagistrat: string;
        numeroDeProposition: number | null;
        observantsAnnonces: Array<string> | null;
        posteActuel: string | null;
        posteCible: string | null;
        rang: string | null;
        /**
         * always 2
         */
        version: number;
        lockedReason: 'ARCHIVED_SESSION' | 'RESTITUE' | null;
        status: {
            dates: Array<{
                day: number;
                month: number;
                year: number;
            }>;
            value: 'A_RESTITUER' | 'DSJ_PLANNED' | 'DSJ_RESTITUE';
        };
    };
    /**
     * the membres of the session formation, deactivated ones included, who excluded the current or the targeted juridiction; empty outside the secretariat
     */
    excludedJuridictionConflicts: Array<{
        juridiction: {
            id: string;
            label: string | null;
        };
        membre: {
            firstName: string;
            id: string;
            lastName: string;
        };
    }>;
    expectedRapporteursCount: number | null;
    hasAttachment: boolean;
    id: string;
    isArchived: boolean;
    /**
     * the secretariat is asked for a juridiction sheet: the targeted poste requires one, none is attached and the alert is not hidden
     */
    juridictionSheetRequired: boolean;
    /**
     * in protocol order
     */
    membresDeportes: Array<{
        firstName: string;
        id: string;
        lastName: string;
    }>;
    /**
     * null when the user keeps no personal notes on this file
     */
    memo: {
        visibility: 'PRIVATE';
    } | {
        value: string | null;
        visibility: 'VISIBLE';
    } | null;
    missingEvaluation: boolean;
    missingEvaluationComment: string | null;
    nonAffectableMembres: Array<{
        id: string;
        reason: 'DEPORTE' | 'EXCLUDED_MAGISTRAT';
    }>;
    /**
     * empty when the user cannot update the membres déportés on this file
     */
    nonDeportableMembres: Array<{
        id: string;
        reason: 'RAPPORTEUR';
    }>;
    observations: Array<{
        audition: {
            date: {
                day: number;
                month: number;
                year: number;
            };
            time: {
                hours: number;
                minutes: number;
                seconds: number;
            };
        } | null;
        date: {
            day: number;
            month: number;
            year: number;
        };
        followUp: 'REFERENCE' | 'ALERT' | 'INTERESTING' | null;
        hasDescription: boolean;
        hasUserComment: boolean;
        id: string;
        magistrat: {
            id: string;
            name: string;
        };
    }>;
    priorites: Array<'ETOILE' | 'OUTRE_MER' | 'PROFILE'>;
    rapporteurs: Array<{
        firstName: string;
        id: string;
        lastName: string;
    }>;
    /**
     * the rapporteurs in place who keep the file despite a warning, for the secretariat only
     */
    rapporteurWarnings: Array<{
        id: string;
        reason: 'EXCLUDED_MAGISTRAT';
    }>;
    synthese: {
        canRead: boolean;
        canWrite: boolean;
        id: string;
        /**
         * null when the synthèse is not shared with the user
         */
        visibility: 'PRIVATE' | 'VISIBLE' | null;
    } | null;
};

export type DetailedSessionDto = {
    date: {
        day: number;
        month: number;
        year: number;
    };
    dateRange: {
        max: string;
        min: string;
    };
    dsjPresentationDate: {
        day: number;
        month: number;
        year: number;
    } | null;
    dueDate: {
        day: number;
        month: number;
        year: number;
    } | null;
    formation: 'SIEGE' | 'PARQUET';
    id: string;
    isArchivable: boolean;
    isArchived: boolean;
    isDeletable: boolean;
    issues: Array<{
        commentRequired: boolean;
        label: string;
        value: 'AVIS_CONFORME_OU_FAVORABLE' | 'AVIS_NON_CONFORME_OU_DEFAVORABLE' | 'SURSIS_A_STATUER' | 'RETRAIT' | 'DESISTEMENT' | 'ATTENTE_COMPLEMENT_DSJ';
    }>;
    isValidated: boolean;
    label: string;
    name: string;
    observationsClosingDate: {
        day: number;
        month: number;
        year: number;
    };
    posteStartDate: {
        day: number;
        month: number;
        year: number;
    } | null;
    typeDeSaisine: 'TRANSPARENCE_GDS';
};

export type UpdateSessionDto = {
    date: string;
    dsjPresentationDate: string | null;
    dueDate: string | null;
    name: string;
    observationsClosingDate: string;
    posteStartDate: string | null;
};

export type LolfiMagistratUrlDto = {
    url: string;
};

export type CreatedSyntheseDto = {
    id: string;
};

export type AttachSyntheseFilesDto = {
    files: Array<Blob | File>;
};

export type IncludeFilesInSyntheseContentDto = {
    files: Array<Blob | File>;
};

export type IncludedFilesInSyntheseContentDto = {
    items: Array<{
        id: string;
        name: string;
        type: string;
        url: string;
    }>;
};

export type WriteSyntheseContentDto = {
    content: string;
};

export type UpdateSyntheseReadersListDto = {
    readerIds: Array<string>;
};

export type GeneratedSyntheseAttachmentPublicUrlDto = {
    id: string;
    name: string;
    type: string;
    url: string;
};

export type DetailedSyntheseDto = {
    auditionDate: {
        day: number;
        month: number;
        year: number;
    } | null;
    auditionRequired: boolean;
    auditionRequirement: 'POSTE' | 'SECRETARIAT' | null;
    auditionTime: {
        hours: number;
        minutes: number;
        seconds: number;
    } | null;
    biography: string;
    birthDate: {
        day: number;
        month: number;
        year: number;
    } | null;
    canScheduleAudition: boolean;
    detectedMagistratId: string | null;
    grade: 'G1' | 'G2' | 'G3' | 'G3sup' | 'HH' | 'I' | 'II' | 'MH' | null;
    isArchived: boolean;
    lastPosteDate: {
        day: number;
        month: number;
        year: number;
    } | null;
    missingEvaluation: boolean;
    name: string | null;
    poste: string | null;
    priorites: Array<'ETOILE' | 'OUTRE_MER' | 'PROFILE'>;
    rank: string | null;
    rapporteursMissing: boolean;
    targetedGrade: 'G1' | 'G2' | 'G3' | 'G3sup' | 'HH' | 'I' | 'II' | 'MH' | null;
    targetedPoste: string | null;
    observantsAnnonces: Array<string>;
    issue: {
        comment: string | null;
        label: string;
        status: 'FINAL' | 'PENDING';
        value: 'AVIS_CONFORME_OU_FAVORABLE' | 'AVIS_NON_CONFORME_OU_DEFAVORABLE' | 'SURSIS_A_STATUER' | 'RETRAIT' | 'DESISTEMENT' | 'ATTENTE_COMPLEMENT_DSJ';
    } | null;
    synthese: {
        attachments: Array<{
            addedAt: string;
            addedBy: {
                id: string;
                name: string;
            } | null;
            id: string;
            name: string;
            size: number | null;
            type: string;
        }>;
        author: {
            firstName: string;
            id: string;
            lastName: string;
        } | null;
        /**
         * renaming or detaching the files, not adding some
         */
        canManageAttachments: boolean;
        canWrite: boolean;
        content: string;
        readers: Array<{
            firstName: string;
            id: string;
            lastName: string;
        }>;
        screenshots: Array<{
            id: string;
            name: string;
            type: string;
            url: string;
        }>;
    };
};

export type ListedSyntheseReadersDto = {
    items: Array<{
        displayedRole: {
            id: 'SECRETAIRE_GENERAL' | 'SECRETAIRE_GENERAL_ADJOINT' | 'AGENT_DU_POLE_NOMINATION' | 'PRESIDENT_SIEGE' | 'PRESIDENT_SUPPLEANT_SIEGE' | 'PRESIDENT_PARQUET' | 'PRESIDENT_SUPPLEANT_PARQUET' | 'MEMBRE_PARQUET' | 'MEMBRE_SIEGE' | 'MEMBRE_COMMUN';
            label: string;
        };
        firstName: string;
        id: string;
        lastName: string;
    }>;
};

export type PaginatedMembreListItemDto = {
    currentPageIndex: number;
    items: Array<{
        excludedJuridictions: Array<{
            id: string;
            label: string | null;
        }>;
        firstName: string;
        formation: {
            id: 'COMMUN' | 'PARQUET' | 'SIEGE';
            label: string;
        };
        id: string;
        lastName: string;
        status: 'ACTIVE' | 'DEACTIVATED';
    }>;
    links?: {
        next?: string;
        previous?: string;
    };
    nextPageIndex?: number;
    previousPageIndex?: number;
    totalCount: number;
};

export type DetailedMembreDto = {
    email: string;
    firstName: string;
    formation: {
        id: 'COMMUN' | 'PARQUET' | 'SIEGE';
        label: string;
    };
    gender: string;
    id: string;
    lastName: string;
    titre: string | null;
    titreDeDeport: string | null;
    excludedJuridictions: Array<{
        id: string;
        label: string | null;
    }>;
    excludedMagistrats: Array<{
        currentPoste: {
            fonction: {
                id: string;
                label: string;
            } | null;
            juridiction: {
                id: string;
                label: string | null;
            };
        } | null;
        grade: string | null;
        id: string;
        name: string;
        status: 'ACTIVE' | 'INACTIVE';
    }>;
    stats: Array<{
        count: number;
        targetedGrade: 'G1' | 'G2' | 'G3' | 'G3sup' | 'HH' | 'I' | 'II' | 'MH';
        year: number;
    }>;
};

export type ExcludeJuridictionsDto = {
    juridictionIds: Array<string>;
};

export type ExcludeMagistratsDto = {
    magistratIds: Array<string>;
};

export type UpdateMembreTitreDto = {
    titre: string | null;
};

export type ListedJuridictions = {
    items: Array<{
        id: string;
        label: string | null;
        type: string;
        ville: string | null;
    }>;
};

export type IngestedLolfiArchiveDto = {
    errors?: Array<{
        computed: string;
        expected?: string;
        file: string;
        message: string;
        type: 'LolfiHashError';
    } | {
        message: string;
        missingFile: string;
        type: 'LolfiMissingFileError';
    } | {
        message: string;
        type: 'Unknown';
    }>;
    id: number;
    status: 'STARTED' | 'FAILED';
};

export type JobStatusEnum = 'IDLE' | 'RUNNING' | 'FAILED' | 'SUCCEEDED' | 'CANCELED';

export type PaginatedJobsDto = {
    currentPageIndex: number;
    items: Array<{
        createdAt: string;
        endedAt: string | null;
        id: number;
        startedAt: string | null;
        status: 'IDLE' | 'RUNNING' | 'FAILED' | 'SUCCEEDED' | 'CANCELED';
    }>;
    links?: {
        next?: string;
        previous?: string;
    };
    nextPageIndex?: number;
    previousPageIndex?: number;
    totalCount: number;
};

export type DetailedJobDto = {
    createdAt: string;
    endedAt: string | null;
    files: Array<{
        endedAt: string | null;
        fileSha256: string;
        id: string;
        messages: Array<{
            entityId: string | null;
            entityNumber: number | null;
            severity: 'ERROR' | 'WARNING';
            text: string;
        }>;
        name: string;
        requirements: Array<{
            requiredFileId: string;
        }>;
        startedAt: string | null;
        status: 'IDLE' | 'RUNNING' | 'FAILED' | 'SUCCEEDED' | 'CANCELED';
    }>;
    id: number;
    messages: Array<{
        severity: 'ERROR' | 'WARNING';
        text: string;
    }>;
    startedAt: string | null;
    status: 'IDLE' | 'RUNNING' | 'FAILED' | 'SUCCEEDED' | 'CANCELED';
};

export type ListedSecretairesDeSeanceDto = {
    items: Array<{
        firstName: string;
        fonctionAuCsm: 'SECRETAIRE_GENERAL' | 'SECRETAIRE_GENERAL_ADJOINT';
        gender: 'FEMALE' | 'MALE';
        id: string;
        lastName: string;
        titre: string | null;
    }>;
};

export type FoundRepresentantsDsjDto = {
    items: Array<{
        id: string;
        name: string;
    }>;
};

export type CreateRepresentantDsjDto = {
    name: string;
};

export type CreatedRepresentantDsjDto = {
    id: string;
    name: string;
};

export type FoundDocsMembresDto = {
    items: Array<{
        firstName: string;
        fonctionAuCsm: 'PRESIDENT_SIEGE' | 'PRESIDENT_PARQUET' | 'PRESIDENT_SUPPLEANT_SIEGE' | 'PRESIDENT_SUPPLEANT_PARQUET' | null;
        gender: 'FEMALE' | 'MALE';
        id: string;
        lastName: string;
        titre: string | null;
    }>;
};

export type FoundSessionDocsDto = {
    items: Array<{
        createdAt: string;
        createdBy: {
            id: string;
            name: string;
        } | null;
        draftChangesBy: 'PERSON' | 'PERSON_AND_SYSTEM' | 'SYSTEM' | null;
        draftUpdate: {
            at: string;
            by: {
                id: string;
                name: string;
            } | null;
            causes: Array<'DEPORT' | 'DESIGNATION' | 'ORDRE_DU_JOUR_DATE' | 'ORDRE_DU_JOUR_PROPOSITIONS' | 'ORDRE_DU_JOUR_TEXT' | 'ISSUE' | 'RAPPORTEURS' | 'SESSION_DATE'>;
            origin: 'PERSON' | 'SYSTEM';
        } | null;
        id: string;
        name: string;
        noticesDeRestitution: Array<{
            date: {
                day: number;
                month: number;
                year: number;
            };
            hasRestitution: boolean;
            id: string;
            otherOrdresDuJourCount: number;
            presidentDeSeance: {
                firstName: string;
                lastName: string;
            };
            status: 'DRAFT' | 'VALIDATED';
            time: {
                hours: number;
                minutes: number;
                seconds: number;
            };
        }>;
        outdated: boolean;
        procesVerbalId: string | null;
        procesVerbalReadiness: {
            status: 'READY';
        } | {
            status: 'NEVER_PUBLISHED';
        } | {
            propositionsWithoutIssue: number;
            propositionsWithoutRapporteur: number;
            propositionsWithUnpublishedRapporteur: number;
            status: 'INCOMPLETE';
        } | null;
        restitution: {
            status: 'A_RESTITUER';
        } | {
            by: {
                id: string;
                name: string;
            } | null;
            date: {
                day: number;
                month: number;
                year: number;
            };
            endTime: {
                hours: number;
                minutes: number;
                seconds: number;
            } | null;
            noticeDeRestitutionId: string;
            status: 'RESTITUE';
        } | null;
        seanceDate: {
            day: number;
            month: number;
            year: number;
        };
        status: 'DRAFT' | 'VALIDATED';
        type: 'ordreDuJour';
        validatedAt: string | null;
        validatedBy: {
            id: string;
            name: string;
        } | null;
    } | {
        createdAt: string;
        createdBy: {
            id: string;
            name: string;
        } | null;
        draftChangesBy: 'PERSON' | 'PERSON_AND_SYSTEM' | 'SYSTEM' | null;
        draftUpdate: {
            at: string;
            by: {
                id: string;
                name: string;
            } | null;
            causes: Array<'DEPORT' | 'DESIGNATION' | 'ORDRE_DU_JOUR_DATE' | 'ORDRE_DU_JOUR_PROPOSITIONS' | 'ORDRE_DU_JOUR_TEXT' | 'ISSUE' | 'RAPPORTEURS' | 'SESSION_DATE'>;
            origin: 'PERSON' | 'SYSTEM';
        } | null;
        id: string;
        name: string;
        outdated: boolean;
        seanceDate: {
            day: number;
            month: number;
            year: number;
        };
        status: 'DRAFT' | 'VALIDATED';
        type: 'procesVerbal';
        validatedAt: string | null;
        validatedBy: {
            id: string;
            name: string;
        } | null;
    }>;
};

export type DocGenerationSessionReadinessDto = {
    canCreateOrdreDuJour: boolean;
    canCreateProcesVerbal: boolean;
    isReady: boolean;
    ordreDuJourBlocker: 'ARCHIVED' | 'NO_AFFECTATION' | 'ALL_PROPOSITIONS_IN_NOTICE' | null;
    ordreDuJourWarning: 'NEVER_PUBLISHED' | 'UNPUBLISHED_CHANGES' | null;
    procesVerbalBlocker: {
        ordresDuJour: Array<{
            ordreDuJourId: string;
            presidentDeSeanceInitials: string;
            propositionsCount: number;
            propositionsWithoutIssue: number;
            propositionsWithoutRapporteur: number;
            propositionsWithUnpublishedRapporteur: number;
            seanceDate: {
                day: number;
                month: number;
                year: number;
            };
        }>;
        reason: 'NO_ORDRE_DU_JOUR' | 'ALL_ORDRES_DU_JOUR_HAVE_PROCES_VERBAL' | 'NEVER_PUBLISHED' | 'INCOMPLETE_ORDRE_DU_JOUR';
    } | null;
};

export type FoundOrdreDuJourPropositions = {
    ineligible: Array<{
        id: string;
        reason: 'RESTITUE' | 'UNIDENTIFIED';
    }>;
    items: Array<{
        id: string;
        magistrat: {
            name: string;
        };
        number: number;
        rapporteurs: Array<{
            id: string;
        }>;
    }>;
};

export type CreateOrUpdateOrdreDuJourDto = {
    date: {
        day: number;
        month: number;
        year: number;
    };
    presidentDeSeanceId: string;
    propositionIds: Array<string>;
    seanceDate: {
        day: number;
        month: number;
        year: number;
    };
};

export type CreatedOrdreDuJourDto = {
    id: string;
};

export type UpdateOrdreDuJourMetadataDto = {
    date: {
        day: number;
        month: number;
        year: number;
    };
    presidentDeSeanceId: string;
    seanceDate: {
        day: number;
        month: number;
        year: number;
    };
};

export type UpdateOrdreDuJourPropositionsDto = {
    propositionIds: Array<string>;
};

export type DetailedSessionOrdreDuJour = {
    id: string;
    url: string;
};

export type DetailedOrdreDuJourMetadata = {
    canDiscardDraft: boolean;
    canValidate: boolean;
    date: {
        day: number;
        month: number;
        year: number;
    };
    draft: {
        openedAt: string;
        openedBy: {
            id: string;
            name: string;
        } | null;
        systemCauses: Array<'DEPORT' | 'DESIGNATION' | 'ORDRE_DU_JOUR_DATE' | 'ORDRE_DU_JOUR_PROPOSITIONS' | 'ORDRE_DU_JOUR_TEXT' | 'ISSUE' | 'RAPPORTEURS' | 'SESSION_DATE'>;
        systemUpdatedAt: string | null;
        updatedAt: string | null;
        updatedBy: {
            id: string;
            name: string;
        } | null;
    } | null;
    draftChangesBy: 'PERSON' | 'PERSON_AND_SYSTEM' | 'SYSTEM' | null;
    hasValidatedVersion: boolean;
    id: string;
    isManuallyEdited: boolean;
    outdated: boolean;
    outdatedPropositions: number;
    presidentDeSeanceId: string | null;
    seanceDate: {
        day: number;
        month: number;
        year: number;
    };
    session: {
        id: string;
    };
    status: 'DRAFT' | 'VALIDATED';
    validation: {
        at: string;
        by: {
            id: string;
            name: string;
        } | null;
    } | null;
};

export type DetailedOrdreDuJourPropositionsDto = {
    items: Array<string>;
};

export type DetailedOrdreDuJourDocumentBlocksDto = {
    blocks: Array<{
        edited: boolean;
        editedAt: string | null;
        editedBy: {
            id: string;
            name: string;
        } | null;
        generatedHtml?: string;
        html: string;
        id: string;
        kind: 'proposition';
        outdated: boolean;
        propositionId: string | null;
        rapporteurs: Array<string>;
        weight: number;
    }>;
};

export type EditOrdreDuJourPropositionBlockDto = {
    html: string;
    outdated: boolean;
};

export type DetailedSessionProcesVerbalDto = {
    id: string;
    url: string;
};

export type CreateProcesVerbalDto = {
    absentMembreIds: Array<string>;
    hasRenunciation: boolean;
    presidentDeSeanceId: string;
    representantDsjId: string;
    seanceDate: {
        day: number;
        month: number;
        year: number;
    };
    seanceEndingTime: {
        hours: number;
        minutes?: number;
        seconds?: number;
    };
    seanceTime: {
        hours: number;
        minutes?: number;
        seconds?: number;
    };
    secretaireDeSeanceId: string;
    ordreDuJourId: string;
};

export type CreatedProcesVerbalDto = {
    id: string;
};

export type FoundOrdresDuJourDto = {
    items: Array<{
        createdAt: string;
        createdBy: {
            id: string;
            name: string;
        } | null;
        date: {
            day: number;
            month: number;
            year: number;
        };
        draftNoticesDeRestitution: Array<{
            date: {
                day: number;
                month: number;
                year: number;
            };
            id: string;
            presidentDeSeance: {
                firstName: string;
                lastName: string;
            };
            startTime: {
                hours: number;
                minutes: number;
                seconds: number;
            };
        }>;
        formation: 'SIEGE' | 'PARQUET';
        id: string;
        noticeDeRestitution: {
            absentMembres: Array<string>;
            date: {
                day: number;
                month: number;
                year: number;
            };
            endTime: {
                hours: number;
                minutes: number;
                seconds: number;
            } | null;
            hasRenunciation: boolean;
            id: string;
            representantDsjId: string | null;
            secretaireDeSeanceId: string | null;
            startTime: {
                hours: number;
                minutes: number;
                seconds: number;
            };
        } | null;
        presidentDeSeance: {
            firstName: string;
            id: string | null;
            lastName: string;
        };
        procesVerbalId: string | null;
        seanceDate: {
            day: number;
            month: number;
            year: number;
        };
        session: {
            comment: string | null;
            date: {
                day: number;
                month: number;
                year: number;
            };
            id: string;
            name: string;
            typeDeSaisine: 'TRANSPARENCE_GDS';
        };
        validatedAt: string | null;
        validatedBy: {
            id: string;
            name: string;
        } | null;
    }>;
};

export type DetailedProcesVerbalMetadataDto = {
    absentMembres: Array<string>;
    canDiscardDraft: boolean;
    canValidate: boolean;
    changedSinceValidation: Array<'DEPORT' | 'DESIGNATION' | 'ORDRE_DU_JOUR_DATE' | 'ORDRE_DU_JOUR_PROPOSITIONS' | 'ORDRE_DU_JOUR_TEXT' | 'ISSUE' | 'RAPPORTEURS' | 'SESSION_DATE'>;
    draft: {
        openedAt: string;
        openedBy: {
            id: string;
            name: string;
        } | null;
        systemCauses: Array<'DEPORT' | 'DESIGNATION' | 'ORDRE_DU_JOUR_DATE' | 'ORDRE_DU_JOUR_PROPOSITIONS' | 'ORDRE_DU_JOUR_TEXT' | 'ISSUE' | 'RAPPORTEURS' | 'SESSION_DATE'>;
        systemUpdatedAt: string | null;
        updatedAt: string | null;
        updatedBy: {
            id: string;
            name: string;
        } | null;
    } | null;
    draftChangesBy: 'PERSON' | 'PERSON_AND_SYSTEM' | 'SYSTEM' | null;
    hasRenunciation: boolean;
    hasValidatedVersion: boolean;
    id: string;
    isManuallyEdited: boolean;
    ordreDuJourId: string;
    outdated: boolean;
    outdatedPropositions: number;
    presidentDeSeanceId: string | null;
    recordedMembres: Array<string>;
    representantDsjId: string | null;
    seanceDate: {
        day: number;
        month: number;
        year: number;
    };
    seanceEndingTime: {
        hours: number;
        minutes: number;
        seconds: number;
    };
    seanceStartingTime: {
        hours: number;
        minutes: number;
        seconds: number;
    };
    secretaireDeSeanceId: string | null;
    session: {
        id: string;
    };
    status: 'DRAFT' | 'VALIDATED';
    validation: {
        at: string;
        by: {
            id: string;
            name: string;
        } | null;
    } | null;
};

export type UpdateProcesVerbalDto = {
    absentMembreIds: Array<string>;
    hasRenunciation: boolean;
    presidentDeSeanceId: string;
    representantDsjId: string;
    seanceDate: {
        day: number;
        month: number;
        year: number;
    };
    seanceEndingTime: {
        hours: number;
        minutes?: number;
        seconds?: number;
    };
    seanceTime: {
        hours: number;
        minutes?: number;
        seconds?: number;
    };
    secretaireDeSeanceId: string;
};

export type DetailedProcesVerbalDocumentDto = {
    blocks: Array<{
        edited: boolean;
        generatedHtml?: string;
        outdated: boolean;
        weight: number;
        html: string;
        kind: 'intro';
    } | {
        edited: boolean;
        generatedHtml?: string;
        outdated: boolean;
        weight: number;
        issue: 'AVIS_NON_CONFORME_OU_DEFAVORABLE' | 'AVIS_CONFORME_OU_FAVORABLE' | 'RETRAIT' | 'SURSIS_A_STATUER';
        kind: 'section-title';
        text: string;
    } | {
        edited: boolean;
        generatedHtml?: string;
        outdated: boolean;
        weight: number;
        html: string;
        issue: 'AVIS_NON_CONFORME_OU_DEFAVORABLE' | 'AVIS_CONFORME_OU_FAVORABLE' | 'RETRAIT' | 'SURSIS_A_STATUER';
        kind: 'section-intro';
    } | {
        edited: boolean;
        generatedHtml?: string;
        outdated: boolean;
        weight: number;
        html: string;
        editedAt: string | null;
        editedBy: {
            id: string;
            name: string;
        } | null;
        fromOrdreDuJour: boolean;
        kind: 'proposition';
        name: string;
        note: {
            editedAt: string | null;
            editedBy: {
                id: string;
                name: string;
            } | null;
            generatedHtml: string | null;
            html: string | null;
            outdatedBy: 'DEPORT' | 'DESIGNATION' | null;
        };
        ordreDuJourEditedAt: string | null;
        ordreDuJourEditedBy: {
            id: string;
            name: string;
        } | null;
        ordreDuJourHtml: string | null;
        ordreDuJourId: string | null;
        propositionId: string | null;
    } | {
        edited: boolean;
        generatedHtml?: string;
        outdated: boolean;
        weight: number;
        html: string;
        kind: 'conclusion';
    }>;
};

export type EditProcesVerbalBlockDto = {
    html: string;
    outdated: boolean;
};

export type EditProcesVerbalSectionTitleDto = {
    text: string;
};

export type EditProcesVerbalSectionIntroBlockDto = {
    html: string;
};

export type EditProcesVerbalPropositionNoteDto = {
    html: string;
};

export type EditedProcesVerbalPropositionNoteDto = {
    editedAt: string | null;
    editedBy: {
        id: string;
        name: string;
    } | null;
    generatedHtml: string | null;
    html: string | null;
    outdatedBy: 'DEPORT' | 'DESIGNATION' | null;
};

export type ListedNoticesDeRestitutionRestitueDto = {
    currentPageIndex: number;
    items: Array<{
        createdAt: string;
        createdBy: {
            id: string;
            name: string;
        } | null;
        date: {
            day: number;
            month: number;
            year: number;
        };
        endTime: {
            hours: number;
            minutes: number;
            seconds: number;
        } | null;
        formation: 'SIEGE' | 'PARQUET';
        id: string;
        outdated: boolean;
        presidentDeSeance: {
            firstName: string;
            lastName: string;
        };
        restitutionBy: {
            id: string;
            name: string;
        } | null;
        status: 'DRAFT' | 'VALIDATED';
        time: {
            hours: number;
            minutes: number;
            seconds: number;
        };
        updatedAt: string | null;
        updatedBy: {
            id: string;
            name: string;
        } | null;
    }>;
    links?: {
        next?: string;
        previous?: string;
    };
    nextPageIndex?: number;
    previousPageIndex?: number;
    totalCount: number;
};

export type DetailedNoticeDeRestitutionMetadataDto = {
    absentMembreIds: Array<string>;
    canEdit: boolean;
    canValidate: boolean;
    date: {
        day: number;
        month: number;
        year: number;
    };
    draft: {
        openedAt: string;
        openedBy: {
            id: string;
            name: string;
        } | null;
        systemCauses: Array<'DEPORT' | 'DESIGNATION' | 'ORDRE_DU_JOUR_DATE' | 'ORDRE_DU_JOUR_PROPOSITIONS' | 'ORDRE_DU_JOUR_TEXT' | 'ISSUE' | 'RAPPORTEURS' | 'SESSION_DATE'>;
        systemUpdatedAt: string | null;
        updatedAt: string | null;
        updatedBy: {
            id: string;
            name: string;
        } | null;
    } | null;
    formation: 'SIEGE' | 'PARQUET';
    hasRenunciation: boolean;
    hasRestitution: boolean;
    id: string;
    isManuallyEdited: boolean;
    ordresDuJour: Array<{
        comment: string;
        id: string;
    }>;
    outdated: boolean;
    presidentDeSeanceId: string | null;
    recordedMembreIds: Array<string>;
    removedOrdresDuJour: Array<{
        ordreDuJour: {
            id: string;
            presidentDeSeance: {
                firstName: string;
                lastName: string;
            };
            seanceDate: {
                day: number;
                month: number;
                year: number;
            };
        };
        removedAt: string;
        removedBy: {
            id: string;
            name: string;
        } | null;
        takenBy: {
            date: {
                day: number;
                month: number;
                year: number;
            };
            id: string;
            presidentDeSeance: {
                firstName: string;
                lastName: string;
            };
            time: {
                hours: number;
                minutes: number;
                seconds: number;
            };
        };
    }>;
    representantDsjId: string | null;
    restitution: {
        by: {
            id: string;
            name: string;
        } | null;
        date: {
            day: number;
            month: number;
            year: number;
        };
        endTime: {
            hours: number;
            minutes: number;
            seconds: number;
        } | null;
    } | null;
    secretaireDeSeanceId: string | null;
    status: 'DRAFT' | 'VALIDATED';
    time: {
        hours: number;
        minutes: number;
        seconds: number;
    };
    validation: {
        at: string;
        by: {
            id: string;
            name: string;
        } | null;
    } | null;
};

export type CreateOrUpdateNoticeDeRestitutionDto = {
    absentMembres: Array<string>;
    date: {
        day: number;
        month: number;
        year: number;
    };
    hasRenunciation: boolean;
    ordresDuJour: Array<{
        comment: string | null;
        id: string;
    }>;
    presidentDeSeanceId: string;
    representantDsjId: string;
    secretaireDeSeanceId: string;
    time: {
        hours: number;
        minutes?: number;
        seconds?: number;
    };
};

export type CreatedNoticeDeRestitutionDto = {
    id: string;
};

export type DetailedNoticeDeRestitutionPdfDocumentDto = {
    id: string;
    url: string;
};

export type ListedNoticesDeRestitutionARestituerDto = {
    items: Array<{
        canRestituer: boolean;
        createdAt: string;
        createdBy: {
            id: string;
            name: string;
        } | null;
        date: {
            day: number;
            month: number;
            year: number;
        };
        formation: 'SIEGE' | 'PARQUET';
        hasRemovedOrdresDuJour: boolean;
        id: string;
        outdated: boolean;
        presidentDeSeance: {
            firstName: string;
            lastName: string;
        };
        status: 'DRAFT' | 'VALIDATED';
        time: {
            hours: number;
            minutes: number;
            seconds: number;
        };
        updatedAt: string | null;
        updatedBy: {
            id: string;
            name: string;
        } | null;
    }>;
};

export type RestituerNoticeDeRestitutionDto = {
    endTime: {
        hours: number;
        minutes?: number;
        seconds?: number;
    };
};

export type SearchMagistratsResponseDto = {
    currentPageIndex: number;
    items: Array<{
        currentPoste: {
            fonction: {
                id: string;
                label: string;
            } | null;
            juridiction: {
                id: string;
                label: string | null;
            };
        } | null;
        firstName: string;
        grade: string | null;
        gradeAndJuridiction: string | null;
        id: string;
        lastName: string;
        name: string;
        status: 'ACTIVE' | 'INACTIVE';
        usedName: string | null;
    }>;
    links?: {
        next?: string;
        previous?: string;
    };
    nextPageIndex?: number;
    previousPageIndex?: number;
    totalCount: number;
};

export type ListedUnrecognisedMagistratEmailsDto = {
    currentPageIndex: number;
    items: Array<{
        email: string;
        id: string;
        lastAttemptAt: string;
    }>;
    links?: {
        next?: string;
        previous?: string;
    };
    nextPageIndex?: number;
    previousPageIndex?: number;
    totalCount: number;
};

export type AttachUnrecognisedMagistratEmailDto = {
    magistratId: string;
};

export type DetailedMagistratDto = {
    birthDate: {
        day: number;
        month: number;
        year: number;
    } | null;
    careerHistory: string | null;
    currentPoste: {
        fonction: {
            id: string;
            label: string;
        } | null;
        grade: 'G1' | 'G2' | 'G3' | 'G3sup' | 'HH' | 'I' | 'II' | 'MH' | null;
        id: number;
        juridiction: {
            id: string;
            label: string | null;
        };
    } | null;
    externalUrl: string;
    firstName: string;
    grade: string | null;
    gradeDate: {
        day: number;
        month: number;
        year: number;
    } | null;
    id: string;
    installationDate: {
        day: number;
        month: number;
        year: number;
    } | null;
    lastName: string;
    marriedName: string | null;
    name: string;
    nominationDate: {
        day: number;
        month: number;
        year: number;
    } | null;
    professionalEmail: string | null;
    status: 'ACTIVE' | 'INACTIVE';
    usedName: string | null;
};

export type ListedMagistratEmailsDto = {
    items: Array<{
        attachedTo: {
            id: string;
            name: string;
        } | null;
        email: string;
        source: 'LOLFI';
    } | {
        attachedAt: string;
        attachedBy: {
            id: string;
            name: string;
        } | null;
        email: string;
        id: string;
        source: 'FONDATION';
    }>;
};

export type ListedMagistratPhoneNumbersDto = {
    items: Array<{
        date: {
            day: number;
            month: number;
            year: number;
        };
        id: string;
        label: string | null;
        number: string;
        savedBy: {
            id: string;
            name: string;
        } | null;
        source: 'FONDATION';
    } | {
        date: {
            day: number;
            month: number;
            year: number;
        } | null;
        number: string;
        source: 'LOLFI';
    }>;
};

export type AddMagistratPhoneNumberDto = {
    label: string | null;
    number: string;
};

export type UpdateMagistratPhoneNumberDto = {
    label: string | null;
    number: string;
};

export type IdentifyMagistratDto = {
    email: string;
};

export type IdentifiedMagistratDto = {
    magistrat: {
        /**
         * The Fondation identifier, to read the status again later
         */
        id: string;
    };
    /**
     * The professional address of a single active _Magistrat_ or an address an administrator attached to an active _Magistrat_
     */
    status: 'ACTIVE';
} | {
    /**
     * Unknown address, inactive _Magistrat_ or address held by several of them, never told apart
     */
    status: 'UNKNOWN';
};

export type InvalidMagistratEmailDto = {
    errors: Array<{
        code: 'invalid_format';
        format: 'email';
        message: string;
        origin: string;
        path: Array<string>;
        pattern: string;
    } | {
        code: 'too_big';
        inclusive: boolean;
        maximum: number;
        message: string;
        origin: string;
        path: Array<string>;
    }>;
    message: string;
    path: string;
    statusCode: 400;
    timestamp: string;
};

export type FoundMagistratStatusDto = {
    /**
     * - `ACTIVE`: the _Magistrat_ is in the last LOLFI extraction imported successfully
     * - `INACTIVE`: it is no longer
     */
    status: 'ACTIVE' | 'INACTIVE';
};

export type ListedFollowedUpObservationsDto = {
    currentPageIndex: number;
    items: Array<{
        laterPropositions: Array<{
            id: string;
            number: number | null;
            session: {
                date: {
                    day: number;
                    month: number;
                    year: number;
                };
                id: string;
                name: string;
            };
            targeted: {
                grade: string | null;
                poste: string | null;
            };
        }>;
        observation: {
            dateReception: {
                day: number;
                month: number;
                year: number;
            };
            followUp: 'REFERENCE' | 'ALERT' | 'INTERESTING' | null;
            id: string;
            observant: {
                currentPoste: string | null;
                id: string;
                name: string;
            };
            proposition: {
                id: string;
                magistrat: {
                    currentPoste: string | null;
                    grade: string | null;
                    id: string | null;
                    name: string;
                };
                number: number | null;
                targeted: {
                    grade: string | null;
                    poste: string | null;
                };
            };
        };
        session: {
            date: {
                day: number;
                month: number;
                year: number;
            };
            id: string;
            name: string;
            status: 'TO_VALIDATE' | 'ONGOING' | 'RESTITUE' | 'ARCHIVED';
        };
        tracking: {
            comment: string | null;
            status: 'IN_PROGRESS' | 'DONE';
        };
    }>;
    links?: {
        next?: string;
        previous?: string;
    };
    nextPageIndex?: number;
    previousPageIndex?: number;
    totalCount: number;
};

export type ListedFollowedUpObservationSessionYearsDto = {
    items: Array<{
        year: number;
    }>;
};

export type UpdateObservationBlockTrackingDto = {
    comment: string | null;
    status: 'IN_PROGRESS' | 'DONE';
};

export type CreateObservationDto = {
    files?: Array<Blob | File>;
    form: {
        dateReception: string;
        description?: string | null;
        linkedObservationsAttachments?: Array<{
            fileId: string;
            observationId: string;
        }>;
        magistratId: string;
    };
};

export type CreateObservationResponseDto = {
    id: string;
};

export type ListObservationsResponseDto = {
    /**
     * renaming or detaching the attachments, not adding some
     */
    canManageAttachments: boolean;
    observations: Array<{
        attachments: Array<{
            addedAt: string;
            addedBy: {
                id: string;
                name: string;
            } | null;
            id: string;
            name: string;
            size: number | null;
        }>;
        audition: {
            date: {
                day: number;
                month: number;
                year: number;
            };
            time: {
                hours: number;
                minutes: number;
                seconds: number;
            };
        } | null;
        createdAt: string;
        createdBy: {
            firstName: string;
            id: string;
            lastName: string;
        } | null;
        dateReception: string;
        description: string;
        followUp: 'REFERENCE' | 'ALERT' | 'INTERESTING' | null;
        id: string;
        magistrat: {
            currentPoste: string | null;
            firstName: string;
            id: string;
            lastName: string;
            name: string;
        };
        observantObservationsCount: number;
        /**
         * the other propositions of the session the observant observed, most recent reception first, then by proposition number
         */
        relatedPropositions: Array<{
            magistratName: string;
            number: number | null;
            observationId: string;
            propositionId: string;
        }>;
    }>;
};

export type GetObservationDetailsResponseDto = {
    attachments: Array<{
        addedAt: string;
        addedBy: {
            id: string;
            name: string;
        } | null;
        id: string;
        name: string;
        size: number | null;
    }>;
    canComment: boolean;
    canEdit: boolean;
    /**
     * renaming or detaching the attachments, not adding some
     */
    canManageAttachments: boolean;
    description: string;
    followUp: 'REFERENCE' | 'ALERT' | 'INTERESTING' | null;
    followUpComment: string | null;
    id: string;
    isArchived: boolean;
    membreComment: {
        visibility: 'PRIVATE';
    } | {
        comment: string;
        screenshots: Array<{
            id: string;
            name: string;
            url: string;
        }>;
        visibility: 'VISIBLE';
    } | null;
    observant: {
        audition: {
            date: {
                day: number;
                month: number;
                year: number;
            };
            time: {
                hours: number;
                minutes: number;
                seconds: number;
            };
        } | null;
        auditionScheduling: 'SCHEDULABLE' | 'FINAL_ISSUE' | 'LOCKED' | 'NOT_IN_PROGRESS';
        biography: string | null;
        externalUrl: string;
        id: string;
        name: string;
    };
    observedMagistrat: {
        detectedMagistratId: string | null;
        name: string;
        proposedPoste: string | null;
    };
    receptionDate: {
        day: number;
        month: number;
        year: number;
    };
    relatedPropositions: Array<{
        magistratName: string;
        number: number | null;
        observationDate: {
            day: number;
            month: number;
            year: number;
        };
        observationId: string;
        proposedPoste: string | null;
        propositionId: string;
    }>;
};

export type GetObservationAttachmentUrlResponseDto = {
    id: string;
    name: string;
    url: string;
};

export type UpdateObservationDto = {
    files?: Array<Blob | File>;
    form: {
        dateReception: string;
        description?: string | null;
        detachFileIds?: string | Array<string>;
        linkedObservationsAttachments?: Array<{
            fileId: string;
            observationId: string;
        }>;
        magistratId: string;
    };
};

export type AttachMembreCommentScreenshotsDto = {
    files: Array<Blob | File>;
};

export type AttachedMembreCommentScreenshotsDto = {
    items: Array<{
        id: string;
        name: string;
        url: string;
    }>;
};

export type WriteMembreCommentDto = {
    comment: string;
};

export type ScheduleObservantAuditionDto = {
    auditionDate: {
        day: number;
        month: number;
        year: number;
    } | null;
    auditionTime: {
        hours: number;
        minutes?: number;
        seconds?: number;
    } | null;
};

export type FollowUpOnObservationDto = {
    comment: string | null;
    followUp: 'REFERENCE' | 'ALERT' | 'INTERESTING' | null;
};

export type FoundPriorFollowUpsDto = {
    /**
     * the follow-ups given to the latest observations of the proposed magistrat, in display order; empty once they were proposed in between without a sursis à statuer
     */
    followUps: Array<{
        /**
         * the distinct comments given with this follow-up, in the order the observations were received
         */
        comments: Array<string>;
        value: 'REFERENCE' | 'ALERT' | 'INTERESTING';
    }>;
};

export type ListedSessionObservationsDto = {
    currentPageIndex: number;
    items: Array<{
        dateReception: {
            day: number;
            month: number;
            year: number;
        };
        followUp: 'REFERENCE' | 'ALERT' | 'INTERESTING' | null;
        id: string;
        observant: {
            currentPoste: string | null;
            id: string;
            name: string;
        };
        proposition: {
            id: string;
            magistrat: {
                currentPoste: string | null;
                grade: string | null;
                id: string | null;
                name: string;
            };
            number: number | null;
            targeted: {
                grade: string | null;
                poste: string | null;
            };
        };
        canFollowUp: boolean;
        followUpComment: string | null;
    }>;
    links?: {
        next?: string;
        previous?: string;
    };
    nextPageIndex?: number;
    previousPageIndex?: number;
    totalCount: number;
};

export type CountedSessionObservationsDto = {
    total: number;
};

export type ListedObservationsAttachmentsDto = {
    items: Array<{
        fileId: string;
        name: string;
        observationId: string;
    }>;
};

export type ListedObservedPropositionsDto = {
    items: Array<{
        id: string;
        number: number | null;
    }>;
};

export type CreateObservationsDto = {
    files?: Array<Blob | File>;
    form: {
        dateReception: string;
        description?: string | null;
        linkedObservationsAttachments?: Array<{
            fileId: string;
            observationId: string;
        }>;
        magistratId: string;
        propositionIds: Array<string>;
    };
};

export type FollowUpOnObservationsDto = {
    comment: string | null;
    followUp: 'REFERENCE' | 'ALERT' | 'INTERESTING' | null;
    observationIds: Array<string>;
};

export type ListedPremiersPresidentsCourDAppelDto = {
    currentPageIndex: number;
    items: Array<{
        alerts: Array<{
            id: 'RETIREMENT' | 'SEVEN_YEARS_ON_POSTE' | 'PROPOSED_IN_SESSION';
            label: string;
            shortLabel: string;
        }>;
        candidatureCount: number;
        commentPreview: {
            isCut: boolean;
            text: string;
        } | null;
        installationDate: {
            day: number;
            month: number;
            year: number;
        } | null;
        juridiction: {
            id: string;
            label: string;
        };
        magistrat: {
            id: string;
            name: string;
            title: string;
        } | null;
        status: {
            detail: string | null;
            hint: string | null;
            id: 'OCCUPIED' | 'MAY_BECOME_VACANT' | 'VACANT';
            label: string;
            reason: {
                id: 'DECHARGE' | 'DECES' | 'REVOCATION_DISCIPLINAIRE' | 'RETRAITE' | 'RADIATION' | 'NOMINATION_TRANSPARENCE_GDS' | 'MUTATION' | 'AUTRE';
                label: string;
            } | null;
        };
    }>;
    links?: {
        next?: string;
        previous?: string;
    };
    nextPageIndex?: number;
    previousPageIndex?: number;
    totalCount: number;
    alerts: Array<{
        count: number;
        id: 'RETIREMENT' | 'SEVEN_YEARS_ON_POSTE' | 'PROPOSED_IN_SESSION';
        label: string;
    }>;
    deadlines: Array<{
        count: number;
        id: 'WITHIN_SIX_MONTHS' | 'WITHIN_TWELVE_MONTHS';
        label: string;
    }>;
    statuses: Array<{
        count: number;
        id: 'OCCUPIED' | 'MAY_BECOME_VACANT' | 'VACANT';
        label: string;
    }>;
};

export type ListedMagistratsCourDeCassationDto = {
    currentPageIndex: number;
    items: Array<{
        alerts: Array<{
            id: 'RETIREMENT' | 'SEVEN_YEARS_ON_POSTE' | 'PROPOSED_IN_SESSION';
            label: string;
            shortLabel: string;
        }>;
        installationDate: {
            day: number;
            month: number;
            year: number;
        } | null;
        magistrat: {
            commentPreview: {
                isCut: boolean;
                text: string;
            } | null;
            id: string;
            name: string;
            title: string;
        };
        service: {
            id: 'EXTRAORDINARY' | 'ORDINARY';
            label: string;
        };
        status: {
            detail: string | null;
            hint: string | null;
            id: 'OCCUPIED' | 'MAY_BECOME_VACANT' | 'VACANT';
            label: string;
            reason: {
                id: 'DECHARGE' | 'DECES' | 'REVOCATION_DISCIPLINAIRE' | 'RETRAITE' | 'RADIATION' | 'NOMINATION_TRANSPARENCE_GDS' | 'MUTATION' | 'AUTRE';
                label: string;
            } | null;
        };
    }>;
    links?: {
        next?: string;
        previous?: string;
    };
    nextPageIndex?: number;
    previousPageIndex?: number;
    totalCount: number;
    alerts: Array<{
        count: number;
        id: 'RETIREMENT' | 'SEVEN_YEARS_ON_POSTE' | 'PROPOSED_IN_SESSION';
        label: string;
    }>;
    deadlines: Array<{
        count: number;
        id: 'WITHIN_SIX_MONTHS' | 'WITHIN_TWELVE_MONTHS';
        label: string;
    }>;
    statuses: Array<{
        count: number;
        id: 'OCCUPIED' | 'MAY_BECOME_VACANT' | 'VACANT';
        label: string;
    }>;
    fonctions: Array<{
        count: number;
        id: 'PREMIER_PRESIDENT' | 'PRESIDENT_DE_CHAMBRE' | 'CONSEILLER' | 'CONSEILLER_REFERENDAIRE' | 'AUDITEUR_SECOND_GRADE' | 'AUDITEUR_PREMIER_GRADE';
        label: string;
        viviers: Array<{
            candidatureCount: number;
            chambre: {
                id: 'PREMIERE_CIVILE' | 'DEUXIEME_CIVILE' | 'TROISIEME_CIVILE' | 'COMMERCIALE' | 'SOCIALE' | 'CRIMINELLE';
                label: string;
            } | null;
            posteProfile: {
                id: string;
                precision: string;
            } | null;
        }>;
    }>;
};

export type ListedPresidentsTribunalJudiciaireDto = {
    currentPageIndex: number;
    items: Array<{
        alerts: Array<{
            id: 'RETIREMENT' | 'SEVEN_YEARS_ON_POSTE' | 'PROPOSED_IN_SESSION';
            label: string;
            shortLabel: string;
        }>;
        candidatureCount: number;
        commentPreview: {
            isCut: boolean;
            text: string;
        } | null;
        installationDate: {
            day: number;
            month: number;
            year: number;
        } | null;
        juridiction: {
            id: string;
            label: string;
        };
        magistrat: {
            id: string;
            name: string;
            title: string;
        } | null;
        ressort: {
            id: string;
            label: string;
        };
        status: {
            detail: string | null;
            hint: string | null;
            id: 'OCCUPIED' | 'MAY_BECOME_VACANT' | 'VACANT';
            label: string;
            reason: {
                id: 'DECHARGE' | 'DECES' | 'REVOCATION_DISCIPLINAIRE' | 'RETRAITE' | 'RADIATION' | 'NOMINATION_TRANSPARENCE_GDS' | 'MUTATION' | 'AUTRE';
                label: string;
            } | null;
        };
    }>;
    links?: {
        next?: string;
        previous?: string;
    };
    nextPageIndex?: number;
    previousPageIndex?: number;
    totalCount: number;
    alerts: Array<{
        count: number;
        id: 'RETIREMENT' | 'SEVEN_YEARS_ON_POSTE' | 'PROPOSED_IN_SESSION';
        label: string;
    }>;
    deadlines: Array<{
        count: number;
        id: 'WITHIN_SIX_MONTHS' | 'WITHIN_TWELVE_MONTHS';
        label: string;
    }>;
    statuses: Array<{
        count: number;
        id: 'OCCUPIED' | 'MAY_BECOME_VACANT' | 'VACANT';
        label: string;
    }>;
    ressorts: Array<{
        count: number;
        id: string;
        label: string;
    }>;
};

export type DeclareVacancePosteDto = {
    files?: Array<Blob | File>;
    form: {
        reason: 'DECHARGE' | 'DECES' | 'REVOCATION_DISCIPLINAIRE' | 'RETRAITE' | 'RADIATION' | 'NOMINATION_TRANSPARENCE_GDS' | 'MUTATION' | 'AUTRE';
        reasonDetail?: string | null;
        startDate: string;
    };
};

export type ListedVivierDto = {
    currentPageIndex: number;
    items: Array<{
        appel: {
            deadline: {
                day: number;
                month: number;
                year: number;
            } | null;
            id: string;
            label: string;
            publishedOn: {
                day: number;
                month: number;
                year: number;
            } | null;
        };
        comment: string | null;
        id: string;
        magistrat: {
            id: string;
            lolfiId: string;
            name: string;
            currentPoste: {
                fonction: {
                    id: string;
                    label: string;
                } | null;
                juridiction: {
                    id: string;
                    label: string | null;
                };
            } | null;
            grade: string | null;
        };
        magistratStatus: {
            id: 'VERIFIED' | 'UNVERIFIED';
            label: string;
        };
        modifiedOn: {
            day: number;
            month: number;
            year: number;
        } | null;
        sgComment: {
            comment: string | null;
        };
        submittedOn: {
            day: number;
            month: number;
            year: number;
        };
    }>;
    links?: {
        next?: string;
        previous?: string;
    };
    nextPageIndex?: number;
    previousPageIndex?: number;
    totalCount: number;
    candidatureCount: number;
    magistratStatuses: Array<{
        count: number;
        magistratStatus: {
            id: 'VERIFIED' | 'UNVERIFIED';
            label: string;
        };
    }>;
    poste: {
        id: string;
        label: string;
    };
};

export type FoundPosteCommentDto = {
    comment: string | null;
    lastChange: {
        at: string;
        by: {
            id: string;
            name: string;
        } | null;
    } | null;
    maxLength: number;
};

export type FoundVacancePosteDto = {
    alerts: Array<{
        id: 'RETIREMENT' | 'SEVEN_YEARS_ON_POSTE' | 'PROPOSED_IN_SESSION';
        label: string;
        shortLabel: string;
    }>;
    detailMaxLength: number;
    reasons: Array<{
        id: 'DECHARGE' | 'DECES' | 'REVOCATION_DISCIPLINAIRE' | 'RETRAITE' | 'RADIATION' | 'NOMINATION_TRANSPARENCE_GDS' | 'MUTATION' | 'AUTRE';
        label: string;
        detailRequired: boolean;
    }>;
    startDateRange: {
        max: string;
        min: string;
    };
    status: {
        detail: string | null;
        hint: string | null;
        id: 'OCCUPIED' | 'MAY_BECOME_VACANT' | 'VACANT';
        label: string;
        reason: {
            id: 'DECHARGE' | 'DECES' | 'REVOCATION_DISCIPLINAIRE' | 'RETRAITE' | 'RADIATION' | 'NOMINATION_TRANSPARENCE_GDS' | 'MUTATION' | 'AUTRE';
            label: string;
        } | null;
    };
    vacance: {
        attachments: Array<{
            addedAt: string;
            addedBy: {
                id: string;
                name: string;
            } | null;
            id: string;
            name: string;
            size: number | null;
        }>;
        reason: {
            id: 'DECHARGE' | 'DECES' | 'REVOCATION_DISCIPLINAIRE' | 'RETRAITE' | 'RADIATION' | 'NOMINATION_TRANSPARENCE_GDS' | 'MUTATION' | 'AUTRE';
            label: string;
        };
        reasonDetail: string | null;
        startDate: {
            day: number;
            month: number;
            year: number;
        };
        updatedAt: string;
        updatedBy: {
            id: string;
            name: string;
        } | null;
    } | null;
};

export type OpenedVacancePosteAttachmentDto = {
    id: string;
    name: string;
    url: string;
};

export type WritePosteCommentDto = {
    comment: string;
};

export type CreateAppelACandidaturesDto = {
    comment?: string | null;
    deadline?: string | null;
    lignesDirectricesDeGestionAdaptations?: Array<string> | null;
    publishedOn?: string | null;
    targetJuridictions?: Array<string> | null;
    targetJuridictionTypes?: Array<'COUR_D_APPEL' | 'TRIBUNAL_JUDICIAIRE'> | null;
    targetPostes?: Array<{
        adaptsLignesDirectricesDeGestion: boolean;
        chambre?: 'PREMIERE_CIVILE' | 'DEUXIEME_CIVILE' | 'TROISIEME_CIVILE' | 'COMMERCIALE' | 'SOCIALE' | 'CRIMINELLE' | null;
        fonction: 'PREMIER_PRESIDENT' | 'PRESIDENT_DE_CHAMBRE' | 'CONSEILLER' | 'CONSEILLER_REFERENDAIRE' | 'AUDITEUR_SECOND_GRADE' | 'AUDITEUR_PREMIER_GRADE';
        id?: string | null;
        posteProfileId?: string | null;
        precision?: string | null;
        profiled: boolean;
    }> | null;
    type: 'GENERAL' | 'SPECIFIC' | 'CCASS';
};

export type CreatedAppelACandidaturesDto = {
    id: string;
};

export type FoundAppelACandidaturesFormDto = {
    commentMaxLength: number;
    dateRange: {
        max: string;
        min: string;
    };
    generalAppelHeads: Array<{
        id: 'COUR_D_APPEL' | 'TRIBUNAL_JUDICIAIRE';
        label: string;
    }>;
    postePrecisionMaxLength: number;
    targetJuridictionTypes: Array<{
        juridictions: Array<{
            id: string;
            label: string;
            shortLabel: string;
            type: 'COUR_D_APPEL' | 'TRIBUNAL_JUDICIAIRE';
        }>;
        type: {
            id: 'COUR_D_APPEL' | 'TRIBUNAL_JUDICIAIRE';
            label: string;
        };
        typeInSentence: string;
    }>;
    targetPostes: Array<{
        chambre: {
            id: 'PREMIERE_CIVILE' | 'DEUXIEME_CIVILE' | 'TROISIEME_CIVILE' | 'COMMERCIALE' | 'SOCIALE' | 'CRIMINELLE';
            label: string;
        } | null;
        fonction: {
            id: 'PREMIER_PRESIDENT' | 'PRESIDENT_DE_CHAMBRE' | 'CONSEILLER' | 'CONSEILLER_REFERENDAIRE' | 'AUDITEUR_SECOND_GRADE' | 'AUDITEUR_PREMIER_GRADE';
            label: string;
        };
        label: string;
        postesProfiles: Array<{
            id: string;
            lastAppel: {
                publishedOn: {
                    day: number;
                    month: number;
                    year: number;
                };
            } | null;
            precision: string;
        }>;
        profiled: boolean;
        repeatable: boolean;
        titleInSentence: string;
    }>;
    types: Array<{
        scope: string;
        targetPick: 'JURIDICTION_TYPES' | 'JURIDICTIONS' | 'POSTES';
        type: {
            id: 'GENERAL' | 'SPECIFIC' | 'CCASS';
            label: string;
        };
    }>;
};

export type ListedAppelsACandidaturesDto = {
    currentPageIndex: number;
    items: Array<{
        activeCandidatureCount: number;
        canChange: boolean;
        canChangeType: boolean;
        canDelete: boolean;
        canGenerateDocument: boolean;
        canListCandidatures: boolean;
        canPublish: boolean;
        changeNeedsConfirmation: boolean;
        comment: string | null;
        createdOn: {
            day: number;
            month: number;
            year: number;
        };
        deadline: {
            day: number;
            month: number;
            year: number;
        } | null;
        deletionRefusal: string | null;
        document: {
            editNeedsConfirmation: boolean;
            isGenerated: boolean;
            signedVersionOutdated: boolean;
            status: {
                id: 'DRAFT' | 'VALIDATED' | 'SIGNED' | 'PUBLISHED';
                label: string;
            };
            summary: string;
            typeChangeDiscardsText: boolean;
        } | null;
        documentMetadataRequired: boolean;
        history: Array<{
            action: 'CREATED' | 'UPDATED' | 'DELETED' | 'DOCUMENT_GENERATED' | 'DOCUMENT_UPDATED' | 'DOCUMENT_VALIDATED' | 'DOCUMENT_DELETED' | 'PUBLISHED';
            at: string;
            by: {
                id: string;
                name: string;
            } | null;
            changes: Array<{
                change: {
                    id: 'ADDED' | 'CHANGED' | 'REMOVED';
                    label: string;
                };
                label: string;
                targets: Array<{
                    label: string;
                }> | null;
            }>;
        }>;
        id: string;
        lastUpdate: {
            at: string;
            by: {
                id: string;
                name: string;
            } | null;
        } | null;
        lignesDirectricesDeGestionAdaptations: Array<{
            id: string;
            label: string;
            shortLabel: string;
            type: 'COUR_D_APPEL' | 'TRIBUNAL_JUDICIAIRE';
        }>;
        lignesDirectricesDeGestionCheckRequired: boolean;
        publicationRefusal: string | null;
        published: {
            at: string;
            by: {
                id: string;
                name: string;
            } | null;
        } | null;
        publishedOn: {
            day: number;
            month: number;
            year: number;
        } | null;
        status: {
            id: 'UNPUBLISHED' | 'PUBLISHED';
            label: string;
        };
        targetJuridictions: Array<{
            id: string;
            label: string;
            shortLabel: string;
            type: 'COUR_D_APPEL' | 'TRIBUNAL_JUDICIAIRE';
        }>;
        targetJuridictionTypes: Array<{
            id: 'COUR_D_APPEL' | 'TRIBUNAL_JUDICIAIRE';
            label: string;
        }>;
        targetLabel: string;
        targetPostes: Array<{
            adaptsLignesDirectricesDeGestion: boolean;
            chambre: {
                id: 'PREMIERE_CIVILE' | 'DEUXIEME_CIVILE' | 'TROISIEME_CIVILE' | 'COMMERCIALE' | 'SOCIALE' | 'CRIMINELLE';
                label: string;
            } | null;
            fonction: {
                id: 'PREMIER_PRESIDENT' | 'PRESIDENT_DE_CHAMBRE' | 'CONSEILLER' | 'CONSEILLER_REFERENDAIRE' | 'AUDITEUR_SECOND_GRADE' | 'AUDITEUR_PREMIER_GRADE';
                label: string;
            };
            id: string;
            label: string;
            posteProfileId: string | null;
            precision: string | null;
            precisionLabel: string | null;
            profiled: boolean;
            title: string;
        }>;
        type: {
            id: 'GENERAL' | 'SPECIFIC' | 'CCASS';
            label: string;
        };
        typeChangeRefusal: string | null;
        typeInSentence: string;
    }>;
    links?: {
        next?: string;
        previous?: string;
    };
    nextPageIndex?: number;
    previousPageIndex?: number;
    totalCount: number;
    statuses: Array<{
        id: 'UNPUBLISHED' | 'PUBLISHED';
        label: string;
    }>;
    types: Array<{
        id: 'GENERAL' | 'SPECIFIC' | 'CCASS';
        label: string;
    }>;
    years: Array<number>;
};

export type FoundAppelACandidaturesDto = {
    appel: {
        activeCandidatureCount: number;
        canChange: boolean;
        canChangeType: boolean;
        canDelete: boolean;
        canGenerateDocument: boolean;
        canListCandidatures: boolean;
        canPublish: boolean;
        changeNeedsConfirmation: boolean;
        comment: string | null;
        createdOn: {
            day: number;
            month: number;
            year: number;
        };
        deadline: {
            day: number;
            month: number;
            year: number;
        } | null;
        deletionRefusal: string | null;
        document: {
            editNeedsConfirmation: boolean;
            isGenerated: boolean;
            signedVersionOutdated: boolean;
            status: {
                id: 'DRAFT' | 'VALIDATED' | 'SIGNED' | 'PUBLISHED';
                label: string;
            };
            summary: string;
            typeChangeDiscardsText: boolean;
        } | null;
        documentMetadataRequired: boolean;
        history: Array<{
            action: 'CREATED' | 'UPDATED' | 'DELETED' | 'DOCUMENT_GENERATED' | 'DOCUMENT_UPDATED' | 'DOCUMENT_VALIDATED' | 'DOCUMENT_DELETED' | 'PUBLISHED';
            at: string;
            by: {
                id: string;
                name: string;
            } | null;
            changes: Array<{
                change: {
                    id: 'ADDED' | 'CHANGED' | 'REMOVED';
                    label: string;
                };
                label: string;
                targets: Array<{
                    label: string;
                }> | null;
            }>;
        }>;
        id: string;
        lastUpdate: {
            at: string;
            by: {
                id: string;
                name: string;
            } | null;
        } | null;
        lignesDirectricesDeGestionAdaptations: Array<{
            id: string;
            label: string;
            shortLabel: string;
            type: 'COUR_D_APPEL' | 'TRIBUNAL_JUDICIAIRE';
        }>;
        lignesDirectricesDeGestionCheckRequired: boolean;
        publicationRefusal: string | null;
        published: {
            at: string;
            by: {
                id: string;
                name: string;
            } | null;
        } | null;
        publishedOn: {
            day: number;
            month: number;
            year: number;
        } | null;
        status: {
            id: 'UNPUBLISHED' | 'PUBLISHED';
            label: string;
        };
        targetJuridictions: Array<{
            id: string;
            label: string;
            shortLabel: string;
            type: 'COUR_D_APPEL' | 'TRIBUNAL_JUDICIAIRE';
        }>;
        targetJuridictionTypes: Array<{
            id: 'COUR_D_APPEL' | 'TRIBUNAL_JUDICIAIRE';
            label: string;
        }>;
        targetLabel: string;
        targetPostes: Array<{
            adaptsLignesDirectricesDeGestion: boolean;
            chambre: {
                id: 'PREMIERE_CIVILE' | 'DEUXIEME_CIVILE' | 'TROISIEME_CIVILE' | 'COMMERCIALE' | 'SOCIALE' | 'CRIMINELLE';
                label: string;
            } | null;
            fonction: {
                id: 'PREMIER_PRESIDENT' | 'PRESIDENT_DE_CHAMBRE' | 'CONSEILLER' | 'CONSEILLER_REFERENDAIRE' | 'AUDITEUR_SECOND_GRADE' | 'AUDITEUR_PREMIER_GRADE';
                label: string;
            };
            id: string;
            label: string;
            posteProfileId: string | null;
            precision: string | null;
            precisionLabel: string | null;
            profiled: boolean;
            title: string;
        }>;
        type: {
            id: 'GENERAL' | 'SPECIFIC' | 'CCASS';
            label: string;
        };
        typeChangeRefusal: string | null;
        typeInSentence: string;
    };
    candidatureCount: number;
    heading: string;
    period: {
        id: 'ONGOING' | 'PAST';
        label: string;
    };
    signataires: Array<{
        id: 'PRESIDENT_SIEGE' | 'PRESIDENT_SUPPLEANT_SIEGE';
        label: string;
    }>;
    title: string;
};

export type ListedCandidaturesDto = {
    currentPageIndex: number;
    items: Array<{
        closedOn: {
            day: number;
            month: number;
            year: number;
        } | null;
        comment: string | null;
        id: string;
        magistrat: {
            id: string;
            lolfiId: string;
            name: string;
        };
        magistratStatus: {
            id: 'VERIFIED' | 'UNVERIFIED';
            label: string;
        };
        modifiedOn: {
            day: number;
            month: number;
            year: number;
        } | null;
        sgComment: {
            comment: string | null;
        };
        status: {
            id: 'ACTIVE' | 'INACTIVE' | 'CLOSED';
            label: string;
        };
        submittedOn: {
            day: number;
            month: number;
            year: number;
        };
        withdrawnOn: {
            day: number;
            month: number;
            year: number;
        } | null;
    }>;
    links?: {
        next?: string;
        previous?: string;
    };
    nextPageIndex?: number;
    previousPageIndex?: number;
    totalCount: number;
    statuses: Array<{
        count: number;
        id: 'ACTIVE' | 'INACTIVE' | 'CLOSED';
    }>;
};

export type FoundCandidatureDto = {
    appel: {
        deadline: {
            day: number;
            month: number;
            year: number;
        } | null;
        id: string;
        label: string;
        publishedOn: {
            day: number;
            month: number;
            year: number;
        } | null;
    };
    attachment: {
        name: string;
    } | null;
    closedOn: {
        day: number;
        month: number;
        year: number;
    } | null;
    comment: string | null;
    contact: {
        email: string;
        phone: string;
    };
    magistrat: {
        currentPoste: {
            fonction: {
                id: string;
                label: string;
            } | null;
            juridiction: {
                id: string;
                label: string | null;
            };
        } | null;
        grade: string | null;
        name: string;
    };
    magistratStatus: {
        id: 'VERIFIED' | 'UNVERIFIED';
        label: string;
    };
    modifiedOn: {
        day: number;
        month: number;
        year: number;
    } | null;
    priorProfession: {
        endedOn: {
            day: number;
            month: number;
            year: number;
        };
        profession: string;
        workplace: string;
    } | null;
    relatedMagistrats: Array<{
        firstName: string;
        lastName: string;
        relationship: string;
    }>;
    sgComment: {
        comment: string | null;
        lastChange: {
            at: string;
            by: {
                id: string;
                name: string;
            } | null;
        } | null;
        maxLength: number;
    };
    spouse: {
        profession: string;
        workplace: string;
    } | null;
    status: {
        id: 'ACTIVE' | 'INACTIVE' | 'CLOSED';
        label: string;
    };
    submittedOn: {
        day: number;
        month: number;
        year: number;
    };
    targetPoste: {
        label: string;
    } | null;
    withdrawnOn: {
        day: number;
        month: number;
        year: number;
    } | null;
};

export type WriteCandidatureSgCommentDto = {
    comment: string;
};

export type ListedAppelACandidaturesAttachmentsDto = {
    items: Array<{
        addedAt: string;
        addedBy: {
            id: string;
            name: string;
        } | null;
        canRemove: boolean;
        id: string;
        name: string;
        size: number | null;
        type: {
            id: 'SIGNED_DOCUMENT' | 'TEMPLATE_ANNEX' | 'OTHER';
            label: string;
        };
    }>;
    signedDocument: {
        addedAt: string;
        addedBy: {
            id: string;
            name: string;
        } | null;
        canRemove: boolean;
        id: string;
        name: string;
        size: number | null;
        type: {
            id: 'SIGNED_DOCUMENT' | 'TEMPLATE_ANNEX' | 'OTHER';
            label: string;
        };
    } | null;
    types: Array<{
        additionRefusal: string | null;
        multiple: boolean;
        pdfOnly: boolean;
        replaces: {
            id: string;
            name: string;
        } | null;
        type: {
            id: 'SIGNED_DOCUMENT' | 'TEMPLATE_ANNEX' | 'OTHER';
            label: string;
        };
    }>;
};

export type AddAppelACandidaturesAttachmentsDto = {
    files?: Array<Blob | File>;
    form: {
        replacedFileId?: string | null;
        type: 'SIGNED_DOCUMENT' | 'TEMPLATE_ANNEX' | 'OTHER';
    };
};

export type OpenedAppelACandidaturesAttachmentDto = {
    id: string;
    name: string;
    url: string;
};

export type ListedAppelACandidaturesPostesDto = {
    /**
     * PREMIER_PRESIDENT groups the heads of the cours d'appel and PRESIDENT those of the other juridictions. ALL groups the postes of the Cour de cassation. A group without postes is left out.
     */
    groups: Array<{
        id: 'ALL' | 'PREMIER_PRESIDENT' | 'PRESIDENT';
        label: string;
        /**
         * The postes with an active candidature come first. A poste the appel no longer targets stays listed when it received candidatures.
         */
        postes: Array<{
            activeCandidatureCount: number;
            hasCandidatures: boolean;
            id: string;
            label: string;
            shortLabel: string;
        }>;
    }>;
};

export type UpdateAppelACandidaturesDto = {
    comment?: string | null;
    deadline?: string | null;
    lignesDirectricesDeGestionAdaptations?: Array<string> | null;
    publishedOn?: string | null;
    targetJuridictions?: Array<string> | null;
    targetJuridictionTypes?: Array<'COUR_D_APPEL' | 'TRIBUNAL_JUDICIAIRE'> | null;
    targetPostes?: Array<{
        adaptsLignesDirectricesDeGestion: boolean;
        chambre?: 'PREMIERE_CIVILE' | 'DEUXIEME_CIVILE' | 'TROISIEME_CIVILE' | 'COMMERCIALE' | 'SOCIALE' | 'CRIMINELLE' | null;
        fonction: 'PREMIER_PRESIDENT' | 'PRESIDENT_DE_CHAMBRE' | 'CONSEILLER' | 'CONSEILLER_REFERENDAIRE' | 'AUDITEUR_SECOND_GRADE' | 'AUDITEUR_PREMIER_GRADE';
        id?: string | null;
        posteProfileId?: string | null;
        precision?: string | null;
        profiled: boolean;
    }> | null;
    type: 'GENERAL' | 'SPECIFIC' | 'CCASS';
};

export type PublishAppelACandidaturesDto = {
    deadline: string;
    publishedOn: string;
};

export type GenerateAppelACandidaturesDocumentDto = {
    date: string;
    deadline?: string | null;
    precisions?: Array<{
        id: string;
        precision: string;
    }> | null;
    publishedOn?: string | null;
    signataire?: 'PRESIDENT_SIEGE' | 'PRESIDENT_SUPPLEANT_SIEGE' | null;
};

export type FoundAppelACandidaturesDocumentDto = {
    canDelete: boolean;
    canEdit: boolean;
    canValidate: boolean;
    date: {
        day: number;
        month: number;
        year: number;
    };
    destinataires: Array<{
        civilities: Array<{
            id: 'FEMALE' | 'MALE';
            label: string;
            line: string;
        }>;
        civility: 'FEMALE' | 'MALE';
        id: 'PROCUREUR_GENERAL' | 'CHEF_INSPECTION_GENERALE' | 'PRESIDENT_TSA' | 'DIRECTEUR_SERVICES_JUDICIAIRES' | 'DIRECTEUR_ENM' | 'DIRECTEUR_ENG';
        name: string;
    }>;
    editNeedsConfirmation: boolean;
    headings: Array<{
        label: string;
        level: 2 | 3;
    }>;
    isEdited: boolean;
    isOutdated: boolean;
    pdfUrl: string | null;
    printedFields: Array<'date' | 'deadline' | 'destinataires' | 'precisions' | 'publishedOn' | 'signataire'>;
    signataire: 'PRESIDENT_SIEGE' | 'PRESIDENT_SUPPLEANT_SIEGE';
    status: {
        id: 'DRAFT' | 'VALIDATED' | 'SIGNED' | 'PUBLISHED';
        label: string;
    };
    trace: {
        generated: {
            at: string;
            by: {
                id: string;
                name: string;
            } | null;
        } | null;
        updated: {
            at: string;
            by: {
                id: string;
                name: string;
            } | null;
        } | null;
        validated: {
            at: string;
            by: {
                id: string;
                name: string;
            } | null;
        } | null;
    };
};

export type UpdateAppelACandidaturesDocumentDto = {
    date: string;
    deadline?: string | null;
    precisions?: Array<{
        id: string;
        precision: string;
    }> | null;
    publishedOn?: string | null;
    signataire?: 'PRESIDENT_SIEGE' | 'PRESIDENT_SUPPLEANT_SIEGE' | null;
};

export type ChangeAppelACandidaturesDocumentDestinatairesDto = {
    destinataires: Array<{
        civility: 'FEMALE' | 'MALE';
        fonction: 'PROCUREUR_GENERAL' | 'CHEF_INSPECTION_GENERALE' | 'PRESIDENT_TSA' | 'DIRECTEUR_SERVICES_JUDICIAIRES' | 'DIRECTEUR_ENM' | 'DIRECTEUR_ENG';
    }>;
};

export type ListedPublishedAppelsACandidaturesDto = {
    /**
     * the latest publication first
     */
    items: Array<{
        /**
         * the last day to apply (in Paris), included
         */
        deadline: string | null;
        /**
         * the appel itself (`APPEL`), the version its signataire signed, then its annexes in the order Fondation lists them. Fondation never gives an unsigned version of the appel, and once the appel is published it replaces its signed version but never removes it. Every document is a PDF. A renamed document keeps its `id` and its `updatedAt`, under its new `name`
         */
        documents: Array<{
            /**
             * the id of the file: a replaced file comes back under a new `id`, the old one answers 404
             */
            id: string;
            name: string;
            type: {
                id: 'APPEL' | 'ANNEX';
                label: string;
            };
            /**
             * changes when the file changes: the site downloads it again only then
             */
            updatedAt: string;
            /**
             * the route that downloads it
             */
            url: string;
        }>;
        id: string;
        /**
         * - `ONGOING`: until the deadline, included
         * - `PAST`: after it
         *
         * It turns `PAST` the day after the deadline without `updatedAt` moving: the site reads it on each call
         */
        period: {
            id: 'ONGOING' | 'PAST';
            label: string;
        };
        /**
         * the day the appel opened (in Paris)
         */
        publishedOn: string;
        target: {
            /**
             * the juridictions whose head the appel targets: every open juridiction of the types a `GENERAL` appel picks (cours d'appel, tribunaux judiciaires or both), the juridictions picked for a `SPECIFIC` one, none for a `CCASS` one. Their ids are the codes of the juridictions in LOLFI
             */
            juridictions: Array<{
                /**
                 * whether the appel waives, for this juridiction, the time on the current poste the lignes directrices de gestion ask
                 */
                adaptsLignesDirectricesDeGestion: boolean;
                /**
                 * the head of the juridiction, the poste a candidate applies to
                 */
                fonction: {
                    id: 'PREMIER_PRESIDENT' | 'PRESIDENT';
                    label: string;
                };
                id: string;
                label: string;
            }>;
            /**
             * what the appel targets, ready to show
             */
            label: string;
            /**
             * the postes of the Cour de cassation a `CCASS` appel targets (none for another appel). A fonction may have several postes: one per chambre for a président de chambre or a profiled poste beside the others
             */
            postes: Array<{
                /**
                 * whether the appel waives for this poste the time on the current poste the lignes directrices de gestion ask
                 */
                adaptsLignesDirectricesDeGestion: boolean;
                /**
                 * the chambre a président de chambre heads (null for another fonction)
                 */
                chambre: {
                    id: 'PREMIERE_CIVILE' | 'DEUXIEME_CIVILE' | 'TROISIEME_CIVILE' | 'COMMERCIALE' | 'SOCIALE' | 'CRIMINELLE';
                    label: string;
                } | null;
                fonction: {
                    id: 'PREMIER_PRESIDENT' | 'PRESIDENT_DE_CHAMBRE' | 'CONSEILLER' | 'CONSEILLER_REFERENDAIRE' | 'AUDITEUR_SECOND_GRADE' | 'AUDITEUR_PREMIER_GRADE';
                    label: string;
                };
                /**
                 * the poste a candidate applies to: it keeps its `id` while its fonction, its chambre and its profiling stay the same
                 */
                id: string;
                /**
                 * the poste as the candidates read it and ready to show
                 */
                label: string;
                /**
                 * the duties of a profiled poste as its document prints them (null for another poste)
                 */
                precision: string | null;
            }>;
        };
        type: {
            id: 'GENERAL' | 'SPECIFIC' | 'CCASS';
            label: string;
        };
        /**
         * changes on each change of the appel, its documents included, but not when its `period` turns `PAST`. It also changes when Fondation changes an attachment it keeps for itself, which the list does not give
         */
        updatedAt: string;
    }>;
};

export type InvalidCandidatureDto = {
    /**
     * The path of the request, with its query string
     */
    path: string;
    /**
     * The HTTP status of the answer
     */
    statusCode: number;
    /**
     * When Fondation answered
     */
    timestamp: string;
    /**
     * For the body only: each field that does not follow its schema
     */
    errors?: Array<{
        code: string;
        message: string;
        path: Array<string | number>;
        [key: string]: unknown;
    }>;
    /**
     * `Validation failed` for the body, `Validation failed (uuid is expected)` for the identifier
     */
    message: string;
};

export type SendCandidatureDto = {
    /**
     * The appel the candidature came in through: the same at each sending
     */
    appelACandidatures: {
        id: string;
    };
    /**
     * The file sent before with `PUT /api/public/v1/attachments/{attachmentId}`, `null` without any. Its name comes with the candidature, not with the file: the last version of the candidature gives it. Several candidatures can cite the same file. Fondation does not check that the file was sent for this _Magistrat_: the site is trusted with it
     */
    attachment: {
        /**
         * The `attachmentId` the file was sent under
         */
        id: string;
        /**
         * The name of the file, extension included, as the magistrat sees it
         */
        name: string;
    } | null;
    /**
     * When, on the site, the change this sending carries was made, kept to the millisecond. The latest change wins, whatever the order the sendings come in: a sending changed before the candidature Fondation has, or at the same millisecond, is ignored (204). Fondation judges the deadline of the appel on it (in Paris), not on when the sending comes in
     */
    changedAt: string;
    /**
     * What the magistrat typed in the "Commentaire" field of the form. 2000 characters at most once trimmed. Left out, `null` or empty when there is none. Each version replaces the previous one
     */
    comment?: string | null;
    /**
     * Typed at the deposit: they can differ from those Fondation knows
     */
    contact: {
        email: string;
        phone: string;
    };
    /**
     * Its identifier in Fondation: its name does not travel, Fondation knows it already
     */
    magistrat: {
        id: string;
    };
    /**
     * - `VERIFIED`: the last status known at the deposit is `ACTIVE` and less than 24 hours old
     * - `UNVERIFIED`: the site recorded the deposit with an unverified status, after a failure or a 404 of the status route
     */
    magistratStatus: 'VERIFIED' | 'UNVERIFIED';
    /**
     * `null` without a prior profession
     */
    priorProfession: {
        endedOn: string;
        profession: string;
        workplace: string;
    } | null;
    /**
     * The magistrats related to the candidate, 20 at most: empty without any
     */
    relatedMagistrats: Array<{
        firstName: string;
        lastName: string;
        /**
         * Free text
         */
        relationship: string;
    }>;
    /**
     * `null` without a spouse
     */
    spouse: {
        profession: string;
        workplace: string;
    } | null;
    /**
     * - `SUBMITTED`: a deposit or a change
     * - `WITHDRAWN`: a withdrawal, taken even after the deadline of the appel. Of a candidature Fondation has, it is taken whatever became of the appel or the poste since, unless the nomination of the _Magistrat_ closed it before the day of the withdrawal (`CANDIDATURE_CLOSED`); of one it does not have, it is stored as withdrawn once checked like a deposit. It is final: a later deposit or change is refused (`CANDIDATURE_WITHDRAWN`), a new deposit takes a new identifier, and a later withdrawal is ignored (204), the first one keeping its date
     */
    status: 'SUBMITTED' | 'WITHDRAWN';
    /**
     * When the magistrat first deposited it on the site, the same at each sending
     */
    submittedAt: string;
    /**
     * The poste, the same at each sending: the `id` of one of the `target.juridictions` of the appel, for the head of that juridiction, or of one of its `target.postes`
     */
    target: {
        id: string;
    };
};

export type SendCandidatureRefusedDto = {
    /**
     * The path of the request, with its query string
     */
    path: string;
    /**
     * The HTTP status of the answer
     */
    statusCode: number;
    /**
     * When Fondation answered
     */
    timestamp: string;
    /**
     * - `CANDIDATURE_MISMATCH` (400): a later sending names another appel, poste or _Magistrat_ than the candidature Fondation has: these never change
     * - `UNKNOWN_APPEL` (404): the appel is not in the list of the published appels, deleted or its publication put off since the site read it
     * - `UNKNOWN_MAGISTRAT` (404): no _Magistrat_ has this identifier
     * - `UNKNOWN_TARGET` (409): the appel no longer targets this poste
     * - `DEADLINE_PASSED` (409): a deposit or a change made after the deadline of the appel (`changedAt`, in Paris). Never for a withdrawal
     * - `CANDIDATURE_WITHDRAWN` (409): a deposit or a change of a withdrawn candidature: a withdrawal is final, a new deposit takes a new identifier
     * - `CANDIDATURE_CLOSED` (409): a withdrawal of a candidature closed by the nomination of the _Magistrat_, which the last LOLFI extraction dates after the day of the deposit Fondation has (`submittedAt`, in Paris) and before the day of the withdrawal (`changedAt`, in Paris), whatever the poste: a withdrawal made before or on the day of the nomination is taken, even once LOLFI knows the nomination or sent after it. Never for a deposit or a change, taken as before, nor for the withdrawal of an candidature Fondation does not have. A sending with another `submittedAt` replaces the stored one, like any correction from the site: the closure is then judged on that new day
     * - `MISSING_ATTACHMENT` (409): Fondation has not received the file a deposit or a change cites, or deleted it since, no candidature citing it 7 days after its reception (proposed): send the file, then the candidature again. Checked last, once the other refusals are ruled out, and never for an ignored sending. Never for a withdrawal either: citing a file Fondation has not received, it is stored with the file the candidature already had, if any
     */
    error: 'CANDIDATURE_MISMATCH' | 'UNKNOWN_APPEL' | 'UNKNOWN_MAGISTRAT' | 'UNKNOWN_TARGET' | 'DEADLINE_PASSED' | 'CANDIDATURE_WITHDRAWN' | 'CANDIDATURE_CLOSED' | 'MISSING_ATTACHMENT';
};

export type SendAttachmentRefusedDto = {
    /**
     * The path of the request, with its query string
     */
    path: string;
    /**
     * The HTTP status of the answer
     */
    statusCode: number;
    /**
     * When Fondation answered
     */
    timestamp: string;
    /**
     * - `FILE_TOO_LARGE` (413): the file is over 104857600 bytes (100 MiB), told by its `Content-Length` before Fondation reads it, or while it reads a body sent in chunks
     * - `UNSUPPORTED_FORMAT` (415): its `Content-Type` is none of the four the route takes, its first bytes are not those of the format it names, or it is empty. A PDF has its `%PDF-` header within its first 1024 bytes; a text has no NUL byte among them, unless it starts with a UTF-16 byte order mark
     */
    error: 'FILE_TOO_LARGE' | 'UNSUPPORTED_FORMAT';
};

export type ListedMagistratPropositionsDto = {
    currentPageIndex: number;
    items: Array<{
        auditionDate: {
            day: number;
            month: number;
            year: number;
        } | null;
        auditionRequired: boolean;
        auditionTime: {
            hours: number;
            minutes: number;
            seconds: number;
        } | null;
        canScheduleAudition: boolean;
        id: string;
        issue: {
            comment: string | null;
            value: 'AVIS_CONFORME_OU_FAVORABLE' | 'AVIS_NON_CONFORME_OU_DEFAVORABLE' | 'SURSIS_A_STATUER' | 'RETRAIT' | 'DESISTEMENT' | 'ATTENTE_COMPLEMENT_DSJ';
        } | null;
        name: string;
        number: number | null;
        rapporteurs: Array<{
            firstName: string;
            id: string;
            lastName: string;
        }>;
        session: {
            canOpen: boolean;
            date: {
                day: number;
                month: number;
                year: number;
            };
            formation: 'SIEGE' | 'PARQUET';
            id: string;
            name: string;
            status: 'TO_VALIDATE' | 'ONGOING' | 'RESTITUE' | 'ARCHIVED';
        };
        targetedGrade: string | null;
        targetedPoste: string | null;
    }>;
    links?: {
        next?: string;
        previous?: string;
    };
    nextPageIndex?: number;
    previousPageIndex?: number;
    totalCount: number;
};

export type ListedMagistratObservationsDto = {
    currentPageIndex: number;
    items: Array<{
        dateReception: {
            day: number;
            month: number;
            year: number;
        };
        id: string;
        proposition: {
            auditionDate: {
                day: number;
                month: number;
                year: number;
            } | null;
            auditionRequired: boolean;
            auditionTime: {
                hours: number;
                minutes: number;
                seconds: number;
            } | null;
            canScheduleAudition: boolean;
            id: string;
            issue: {
                comment: string | null;
                value: 'AVIS_CONFORME_OU_FAVORABLE' | 'AVIS_NON_CONFORME_OU_DEFAVORABLE' | 'SURSIS_A_STATUER' | 'RETRAIT' | 'DESISTEMENT' | 'ATTENTE_COMPLEMENT_DSJ';
            } | null;
            name: string;
            number: number | null;
            rapporteurs: Array<{
                firstName: string;
                id: string;
                lastName: string;
            }>;
            session: {
                canOpen: boolean;
                date: {
                    day: number;
                    month: number;
                    year: number;
                };
                formation: 'SIEGE' | 'PARQUET';
                id: string;
                name: string;
                status: 'TO_VALIDATE' | 'ONGOING' | 'RESTITUE' | 'ARCHIVED';
            };
            targetedGrade: string | null;
            targetedPoste: string | null;
        };
    }>;
    links?: {
        next?: string;
        previous?: string;
    };
    nextPageIndex?: number;
    previousPageIndex?: number;
    totalCount: number;
};

export type PaginatedAdminUserListItemDto = {
    currentPageIndex: number;
    items: Array<{
        email: string;
        firstName: string;
        id: string;
        isAdmin: boolean;
        isTechnical: boolean;
        lastName: string;
        role: {
            id: 'SECRETAIRE_GENERAL' | 'SECRETAIRE_GENERAL_ADJOINT' | 'AGENT_DU_POLE_NOMINATION' | 'PRESIDENT_SIEGE' | 'PRESIDENT_SUPPLEANT_SIEGE' | 'PRESIDENT_PARQUET' | 'PRESIDENT_SUPPLEANT_PARQUET' | 'MEMBRE_PARQUET' | 'MEMBRE_SIEGE' | 'MEMBRE_COMMUN';
            label: string;
            group: 'PRESIDENCY' | 'MEMBRE' | 'SECRETARIAT';
        };
        status: 'ACTIVE' | 'DEACTIVATED';
    }>;
    links?: {
        next?: string;
        previous?: string;
    };
    nextPageIndex?: number;
    previousPageIndex?: number;
    totalCount: number;
};

export type CreateUserDto = {
    email: string;
    firstName: string;
    gender: 'FEMALE' | 'MALE';
    isTechnical?: boolean;
    lastName: string;
    password: string;
    role: 'SECRETAIRE_GENERAL' | 'SECRETAIRE_GENERAL_ADJOINT' | 'AGENT_DU_POLE_NOMINATION' | 'PRESIDENT_SIEGE' | 'PRESIDENT_SUPPLEANT_SIEGE' | 'PRESIDENT_PARQUET' | 'PRESIDENT_SUPPLEANT_PARQUET' | 'MEMBRE_PARQUET' | 'MEMBRE_SIEGE' | 'MEMBRE_COMMUN';
};

export type CreatedUserDto = {
    id: string;
};

export type DetailedAdminUserDto = {
    assignableRoles: Array<'SECRETAIRE_GENERAL' | 'SECRETAIRE_GENERAL_ADJOINT' | 'AGENT_DU_POLE_NOMINATION' | 'PRESIDENT_SIEGE' | 'PRESIDENT_SUPPLEANT_SIEGE' | 'PRESIDENT_PARQUET' | 'PRESIDENT_SUPPLEANT_PARQUET' | 'MEMBRE_PARQUET' | 'MEMBRE_SIEGE' | 'MEMBRE_COMMUN'>;
    canDeactivate: boolean;
    canHoldAdminRight: boolean;
    canImpersonate: boolean;
    canManageTechnicalAccount: boolean;
    canReactivate: boolean;
    canResetPassword: boolean;
    deactivatedAt: string | null;
    email: string;
    firstName: string;
    gender: 'FEMALE' | 'MALE';
    id: string;
    isAdmin: boolean;
    isTechnical: boolean;
    lastName: string;
    role: {
        id: 'SECRETAIRE_GENERAL' | 'SECRETAIRE_GENERAL_ADJOINT' | 'AGENT_DU_POLE_NOMINATION' | 'PRESIDENT_SIEGE' | 'PRESIDENT_SUPPLEANT_SIEGE' | 'PRESIDENT_PARQUET' | 'PRESIDENT_SUPPLEANT_PARQUET' | 'MEMBRE_PARQUET' | 'MEMBRE_SIEGE' | 'MEMBRE_COMMUN';
        label: string;
        group: 'PRESIDENCY' | 'MEMBRE' | 'SECRETARIAT';
    };
    status: 'ACTIVE' | 'DEACTIVATED';
    statusChanges: Array<{
        changedAt: string;
        changedBy: {
            id: string;
            name: string;
        } | null;
        status: 'ACTIVE' | 'DEACTIVATED';
    }>;
    titre: string | null;
    titreDeDeport: string | null;
};

export type ListedAdminUserRolesDto = {
    items: Array<{
        id: 'PRESIDENCY' | 'MEMBRE' | 'SECRETARIAT';
        label: string;
        roles: Array<{
            id: 'SECRETAIRE_GENERAL' | 'SECRETAIRE_GENERAL_ADJOINT' | 'AGENT_DU_POLE_NOMINATION' | 'PRESIDENT_SIEGE' | 'PRESIDENT_SUPPLEANT_SIEGE' | 'PRESIDENT_PARQUET' | 'PRESIDENT_SUPPLEANT_PARQUET' | 'MEMBRE_PARQUET' | 'MEMBRE_SIEGE' | 'MEMBRE_COMMUN';
            label: string;
        }>;
    }>;
};

export type ListedFonctionsAuCsmAttribueesDto = {
    items: Array<{
        role: {
            id: 'SECRETAIRE_GENERAL' | 'SECRETAIRE_GENERAL_ADJOINT' | 'AGENT_DU_POLE_NOMINATION' | 'PRESIDENT_SIEGE' | 'PRESIDENT_SUPPLEANT_SIEGE' | 'PRESIDENT_PARQUET' | 'PRESIDENT_SUPPLEANT_PARQUET' | 'MEMBRE_PARQUET' | 'MEMBRE_SIEGE' | 'MEMBRE_COMMUN';
            label: string;
        };
        user: {
            id: string;
            name: string;
            nextRole: {
                id: 'SECRETAIRE_GENERAL' | 'SECRETAIRE_GENERAL_ADJOINT' | 'AGENT_DU_POLE_NOMINATION' | 'PRESIDENT_SIEGE' | 'PRESIDENT_SUPPLEANT_SIEGE' | 'PRESIDENT_PARQUET' | 'PRESIDENT_SUPPLEANT_PARQUET' | 'MEMBRE_PARQUET' | 'MEMBRE_SIEGE' | 'MEMBRE_COMMUN';
                label: string;
            };
        };
    }>;
};

export type UpdateUserNameDto = {
    firstName?: string;
    lastName?: string;
};

export type UpdateUserEmailDto = {
    email: string;
};

export type UpdateUserPasswordDto = {
    password: string;
};

export type UpdateUserRoleDto = {
    role: 'SECRETAIRE_GENERAL' | 'SECRETAIRE_GENERAL_ADJOINT' | 'AGENT_DU_POLE_NOMINATION' | 'PRESIDENT_SIEGE' | 'PRESIDENT_SUPPLEANT_SIEGE' | 'PRESIDENT_PARQUET' | 'PRESIDENT_SUPPLEANT_PARQUET' | 'MEMBRE_PARQUET' | 'MEMBRE_SIEGE' | 'MEMBRE_COMMUN';
};

export type UpdateUserTitreDto = {
    titre: string | null;
};

export type UpdateUserTitreDeDeportDto = {
    /**
     * with its article, e.g. "le Bâtonnier"
     */
    titreDeDeport: string | null;
};

export type RegisterUserDto = {
    email: string;
    firstName: string;
    gender: 'FEMALE' | 'MALE';
    isAdmin?: boolean;
    isTechnical?: boolean;
    lastName: string;
    password: string;
    role?: 'MEMBRE_DU_SIEGE' | 'MEMBRE_DU_PARQUET' | 'MEMBRE_COMMUN' | 'SECRETARIAT_GENERAL' | null;
};

export type RegisteredUserDto = {
    id: string;
};

export type FoundSurveyDto = {
    survey: {
        last: {
            answeredOn: {
                day: number;
                month: number;
                year: number;
            };
        } | null;
        questionnaire: 'MEMBRE' | 'SECRETARIAT';
        status: 'ANSWERED' | 'NOT_ANSWERED' | 'PREVIEW' | 'TEST';
    } | null;
};

export type AnswerSurveyDto = {
    comment: string | null;
    easeRating: number;
    membre: {
        debateContribution: 'NEVER' | 'FROM_1_TO_5' | 'MORE_THAN_5';
        manualWorkShare: 'LESS_THAN_10' | 'FROM_10_TO_25' | 'FROM_25_TO_40' | 'FROM_40_TO_60' | 'MORE_THAN_60';
        reviewThoroughness: 'YES' | 'PARTIALLY' | 'NO_LACK_OF_TIME' | 'NO_LACK_OF_INFORMATION';
    } | null;
    satisfactionRating: number;
    secretariat: {
        manualWorkShare: 'LESS_THAN_10' | 'FROM_10_TO_25' | 'FROM_25_TO_40' | 'FROM_40_TO_60' | 'MORE_THAN_60';
        otherToolPurpose: string | null;
        otherToolUsage: 'NONE' | 'OCCASIONALLY' | 'SIGNIFICANTLY';
    } | null;
};

export type HelpPageEnum = 'MEMBRE' | 'SECRETARIAT_GENERAL';

export type DetailedHelpPageDto = {
    content: string;
    screenshots: Array<{
        id: string;
        name: string;
        url: string;
    }>;
    updatedAt: string;
    updatedBy: {
        id: string;
        name: string;
    } | null;
};

export type IncludeFilesInHelpPageContentDto = {
    files: Array<Blob | File>;
};

export type IncludedFilesInHelpPageContentDto = {
    items: Array<{
        id: string;
        name: string;
        url: string;
    }>;
};

export type WriteHelpPageContentDto = {
    content: string;
};

export type WrittenHelpPageContentDto = {
    removedMediaCount: number;
};

export type ListedFeedbacksDto = {
    currentPageIndex: number;
    items: Array<{
        author: {
            id: string;
            name: string;
        } | null;
        id: string;
        impersonated: {
            id: string;
            name: string;
        } | null;
        openAs: {
            id: string;
            name: string;
        } | null;
        sentAt: string;
        status: {
            changedAt: string | null;
            changedBy: {
                id: string;
                name: string;
            } | null;
            comment: string | null;
            value: 'NEW' | 'ACKNOWLEDGED' | 'PROCESSED' | 'DISMISSED';
        };
        text: string;
        url: string;
    }>;
    links?: {
        next?: string;
        previous?: string;
    };
    nextPageIndex?: number;
    previousPageIndex?: number;
    totalCount: number;
    statuses: Array<{
        count: number;
        id: 'NEW' | 'ACKNOWLEDGED' | 'PROCESSED' | 'DISMISSED';
    }>;
};

export type SendFeedbackDto = {
    text: string;
    url: string;
};

export type ChangeFeedbackStatusDto = {
    comment: string | null;
    status: 'NEW' | 'ACKNOWLEDGED' | 'PROCESSED' | 'DISMISSED';
};

export type ListedActionLogsDto = {
    currentPageIndex: number;
    items: Array<{
        action: {
            id: 'SESSION_VALIDATED' | 'SESSION_UPDATED' | 'SESSION_DELETED' | 'SESSION_COMMENT_UPDATED' | 'RAPPORTEURS_AUTO_AFFECTED' | 'RAPPORTEURS_AFFECTED' | 'AFFECTATIONS_PUBLISHED' | 'AUDITION_ADDED' | 'AUDITION_DATE_DEFINED' | 'AUDITIONS_PUBLISHED' | 'PROPOSITION_COMMENT_DEFINED' | 'OBSERVATION_ADDED' | 'OBSERVATION_UPDATED' | 'OBSERVATION_DELETED' | 'ISSUE_PROPOSITION_DEFINED' | 'DOCUMENT_CREATED' | 'DOCUMENT_METADATA_UPDATED' | 'ORDRE_DU_JOUR_PROPOSITIONS_UPDATED' | 'DOCUMENT_CONTENT_UPDATED' | 'DOCUMENT_VALIDATED' | 'DOCUMENT_DELETED' | 'NOTICE_DE_RESTITUTION_RESTITUEE' | 'SESSION_ARCHIVED' | 'LOGGED_IN' | 'LOGGED_OUT' | 'PASSWORD_CHANGED' | 'EMAIL_CHANGED' | 'ACCOUNT_REACTIVATED' | 'ACCOUNT_DEACTIVATED' | 'ACCOUNT_CREATED' | 'ROLE_CHANGED' | 'ADMIN_RIGHT_GRANTED' | 'ADMIN_RIGHT_REVOKED' | 'IMPERSONATION_STARTED' | 'IMPERSONATION_ENDED' | 'RAPPORT_UPDATED' | 'RAPPORT_STATUS_DEFINED' | 'APPEL_A_CANDIDATURES_CREATED' | 'APPEL_A_CANDIDATURES_UPDATED' | 'APPEL_A_CANDIDATURES_DELETED' | 'APPEL_A_CANDIDATURES_ATTACHMENTS_ADDED' | 'APPEL_A_CANDIDATURES_ATTACHMENT_RENAMED' | 'APPEL_A_CANDIDATURES_ATTACHMENT_REMOVED' | 'APPEL_A_CANDIDATURES_DOCUMENT_CREATED' | 'APPEL_A_CANDIDATURES_DOCUMENT_METADATA_UPDATED' | 'APPEL_A_CANDIDATURES_DOCUMENT_CONTENT_UPDATED' | 'APPEL_A_CANDIDATURES_DOCUMENT_VALIDATED' | 'APPEL_A_CANDIDATURES_DOCUMENT_SIGNED' | 'APPEL_A_CANDIDATURES_DOCUMENT_SIGNATURE_REMOVED' | 'APPEL_A_CANDIDATURES_DOCUMENT_DELETED' | 'APPEL_A_CANDIDATURES_PUBLISHED' | 'CANDIDATURE_SG_COMMENT_DEFINED';
            label: string;
        };
        at: string;
        id: string;
        impersonator: {
            id: string;
            label: string;
        } | null;
        person: {
            id: string;
            label: string;
        };
        target: {
            label: string;
            page: {
                sessionId: string;
                type: 'SESSION';
            } | {
                propositionId: string;
                sessionId: string;
                type: 'PROPOSITION';
            } | {
                documentId: string;
                sessionId: string;
                type: 'ORDRE_DU_JOUR';
            } | {
                documentId: string;
                sessionId: string;
                type: 'PROCES_VERBAL';
            } | {
                documentId: string;
                type: 'NOTICE_DE_RESTITUTION';
            } | {
                type: 'USER';
                userId: string;
            } | {
                appelId: string;
                type: 'APPEL_A_CANDIDATURES';
            } | null;
        };
    }>;
    links?: {
        next?: string;
        previous?: string;
    };
    nextPageIndex?: number;
    previousPageIndex?: number;
    totalCount: number;
};

export type ListedActionLogFiltersDto = {
    actions: Array<{
        id: 'SESSION_VALIDATED' | 'SESSION_UPDATED' | 'SESSION_DELETED' | 'SESSION_COMMENT_UPDATED' | 'RAPPORTEURS_AUTO_AFFECTED' | 'RAPPORTEURS_AFFECTED' | 'AFFECTATIONS_PUBLISHED' | 'AUDITION_ADDED' | 'AUDITION_DATE_DEFINED' | 'AUDITIONS_PUBLISHED' | 'PROPOSITION_COMMENT_DEFINED' | 'OBSERVATION_ADDED' | 'OBSERVATION_UPDATED' | 'OBSERVATION_DELETED' | 'ISSUE_PROPOSITION_DEFINED' | 'DOCUMENT_CREATED' | 'DOCUMENT_METADATA_UPDATED' | 'ORDRE_DU_JOUR_PROPOSITIONS_UPDATED' | 'DOCUMENT_CONTENT_UPDATED' | 'DOCUMENT_VALIDATED' | 'DOCUMENT_DELETED' | 'NOTICE_DE_RESTITUTION_RESTITUEE' | 'SESSION_ARCHIVED' | 'LOGGED_IN' | 'LOGGED_OUT' | 'PASSWORD_CHANGED' | 'EMAIL_CHANGED' | 'ACCOUNT_REACTIVATED' | 'ACCOUNT_DEACTIVATED' | 'ACCOUNT_CREATED' | 'ROLE_CHANGED' | 'ADMIN_RIGHT_GRANTED' | 'ADMIN_RIGHT_REVOKED' | 'IMPERSONATION_STARTED' | 'IMPERSONATION_ENDED' | 'RAPPORT_UPDATED' | 'RAPPORT_STATUS_DEFINED' | 'APPEL_A_CANDIDATURES_CREATED' | 'APPEL_A_CANDIDATURES_UPDATED' | 'APPEL_A_CANDIDATURES_DELETED' | 'APPEL_A_CANDIDATURES_ATTACHMENTS_ADDED' | 'APPEL_A_CANDIDATURES_ATTACHMENT_RENAMED' | 'APPEL_A_CANDIDATURES_ATTACHMENT_REMOVED' | 'APPEL_A_CANDIDATURES_DOCUMENT_CREATED' | 'APPEL_A_CANDIDATURES_DOCUMENT_METADATA_UPDATED' | 'APPEL_A_CANDIDATURES_DOCUMENT_CONTENT_UPDATED' | 'APPEL_A_CANDIDATURES_DOCUMENT_VALIDATED' | 'APPEL_A_CANDIDATURES_DOCUMENT_SIGNED' | 'APPEL_A_CANDIDATURES_DOCUMENT_SIGNATURE_REMOVED' | 'APPEL_A_CANDIDATURES_DOCUMENT_DELETED' | 'APPEL_A_CANDIDATURES_PUBLISHED' | 'CANDIDATURE_SG_COMMENT_DEFINED';
        label: string;
    }>;
    defaultPeriod: 'LAST_7_DAYS' | 'LAST_30_DAYS' | 'LAST_3_MONTHS' | 'LAST_YEAR';
    kinds: Array<{
        id: 'ADDITION' | 'UPDATE' | 'DELETION' | 'VALIDATION' | 'CONNECTION';
        label: string;
    }>;
    oldestAt: string | null;
    periods: Array<{
        id: 'LAST_7_DAYS' | 'LAST_30_DAYS' | 'LAST_3_MONTHS' | 'LAST_YEAR';
        label: string;
    }>;
    persons: Array<{
        id: string;
        label: string;
    }>;
    retention: string;
    sessions: Array<{
        id: string;
        label: string;
    }>;
};

export type GetFileByFileUrlData = {
    body?: never;
    headers?: {
        /**
         * the range of bytes a video player asks
         */
        range?: string;
    };
    path: {
        fileUrlId: string;
    };
    query?: {
        download?: string;
    };
    url: '/api/files/v1/{fileUrlId}';
};

export type GetFileByFileUrlResponses = {
    200: unknown;
};

export type LoginData = {
    body?: LoginDto;
    path?: never;
    query?: never;
    url: '/api/auth/v2/login';
};

export type LoginResponses = {
    204: void;
};

export type LoginResponse = LoginResponses[keyof LoginResponses];

export type IntrospectSessionData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/auth/v2/introspect';
};

export type IntrospectSessionResponses = {
    200: DetailedUserResponseDto;
};

export type IntrospectSessionResponse = IntrospectSessionResponses[keyof IntrospectSessionResponses];

export type ChangePasswordData = {
    body: ChangePasswordDto;
    path?: never;
    query?: never;
    url: '/api/auth/v2/password';
};

export type ChangePasswordResponses = {
    204: void;
};

export type ChangePasswordResponse = ChangePasswordResponses[keyof ChangePasswordResponses];

export type LogoutData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/auth/v2/logout';
};

export type LogoutResponses = {
    204: void;
};

export type LogoutResponse = LogoutResponses[keyof LogoutResponses];

export type ImpersonateData = {
    body?: never;
    path: {
        userId: string;
    };
    query?: never;
    url: '/api/auth/v2/users/{userId}/impersonations';
};

export type ImpersonateResponses = {
    201: CreatedImpersonationDto;
};

export type ImpersonateResponse = ImpersonateResponses[keyof ImpersonateResponses];

export type ListOpenIdProvidersData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/auth/v2/openid/providers';
};

export type ListOpenIdProvidersResponses = {
    200: ListedOpenIdProvidersDto;
};

export type ListOpenIdProvidersResponse = ListOpenIdProvidersResponses[keyof ListOpenIdProvidersResponses];

export type PrepareOpenIdRequestData = {
    body?: never;
    path: {
        provider: string;
    };
    query?: never;
    url: '/api/auth/v2/openid/{provider}/requests';
};

export type PrepareOpenIdRequestResponses = {
    201: PreparedOpenIdRequestDto;
};

export type PrepareOpenIdRequestResponse = PrepareOpenIdRequestResponses[keyof PrepareOpenIdRequestResponses];

export type CallbackData = {
    body?: never;
    path: {
        provider: string;
    };
    query: {
        code: string;
        state: string;
    };
    url: '/api/auth/v2/openid/{provider}/callback';
};

export type CallbackResponses = {
    200: unknown;
};

export type ListNewsEditionsData = {
    body?: never;
    path?: never;
    query?: {
        limit?: number;
        page?: number;
    };
    url: '/api/news/v1';
};

export type ListNewsEditionsResponses = {
    200: ListedNewsEditionsDto;
};

export type ListNewsEditionsResponse = ListNewsEditionsResponses[keyof ListNewsEditionsResponses];

export type FindNewsScreenshotData = {
    body?: never;
    path: {
        newsId: string;
    };
    query?: never;
    url: '/api/news/v1/{newsId}/screenshot';
};

export type FindNewsScreenshotResponses = {
    /**
     * The screenshot of a published news the reader can read, 404 otherwise
     */
    200: unknown;
};

export type ReadNewsData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/news/v1/read';
};

export type ReadNewsResponses = {
    204: void;
};

export type ReadNewsResponse = ReadNewsResponses[keyof ReadNewsResponses];

export type AuthenticateApiClientData = {
    body: AuthenticateApiClientDto;
    path?: never;
    query?: never;
    url: '/api/public/v1/auth';
};

export type AuthenticateApiClientErrors = {
    400: AuthenticateApiClientRefusedDto;
    401: AuthenticateApiClientRefusedDto;
    403: AuthenticateApiClientRefusedDto;
    429: AuthenticateApiClientRefusedDto;
};

export type AuthenticateApiClientError = AuthenticateApiClientErrors[keyof AuthenticateApiClientErrors];

export type AuthenticateApiClientResponses = {
    200: AuthenticatedApiClientDto;
};

export type AuthenticateApiClientResponse = AuthenticateApiClientResponses[keyof AuthenticateApiClientResponses];

export type ListApiClientsData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/administration/v1/api-clients';
};

export type ListApiClientsResponses = {
    200: ListedApiClientsDto;
};

export type ListApiClientsResponse = ListApiClientsResponses[keyof ListApiClientsResponses];

export type CreateApiClientData = {
    body: CreateApiClientDto;
    path?: never;
    query?: never;
    url: '/api/administration/v1/api-clients';
};

export type CreateApiClientResponses = {
    201: CreatedApiClientDto;
};

export type CreateApiClientResponse = CreateApiClientResponses[keyof CreateApiClientResponses];

export type ListApiClientChangesData = {
    body?: never;
    path: {
        clientId: string;
    };
    query?: never;
    url: '/api/administration/v1/api-clients/{clientId}/changes';
};

export type ListApiClientChangesResponses = {
    200: ListedApiClientChangesDto;
};

export type ListApiClientChangesResponse = ListApiClientChangesResponses[keyof ListApiClientChangesResponses];

export type UpdateApiClientData = {
    body: UpdateApiClientDto;
    path: {
        clientId: string;
    };
    query?: never;
    url: '/api/administration/v1/api-clients/{clientId}';
};

export type UpdateApiClientResponses = {
    204: void;
};

export type UpdateApiClientResponse = UpdateApiClientResponses[keyof UpdateApiClientResponses];

export type EndApiClientSecretRotationData = {
    body?: never;
    path: {
        clientId: string;
    };
    query?: never;
    url: '/api/administration/v1/api-clients/{clientId}/secret-rotation';
};

export type EndApiClientSecretRotationResponses = {
    204: void;
};

export type EndApiClientSecretRotationResponse = EndApiClientSecretRotationResponses[keyof EndApiClientSecretRotationResponses];

export type RotateApiClientSecretData = {
    body: RotateApiClientSecretDto;
    path: {
        clientId: string;
    };
    query?: never;
    url: '/api/administration/v1/api-clients/{clientId}/secret-rotation';
};

export type RotateApiClientSecretResponses = {
    201: RotatedApiClientSecretDto;
};

export type RotateApiClientSecretResponse = RotateApiClientSecretResponses[keyof RotateApiClientSecretResponses];

export type RevokeApiClientData = {
    body?: never;
    path: {
        clientId: string;
    };
    query?: never;
    url: '/api/administration/v1/api-clients/{clientId}/revocation';
};

export type RevokeApiClientResponses = {
    204: void;
};

export type RevokeApiClientResponse = RevokeApiClientResponses[keyof RevokeApiClientResponses];

export type ListMembreSessionRapportsData = {
    body?: never;
    path: {
        userId: string;
        sessionId: string;
    };
    query?: never;
    url: '/api/membres/v1/{userId}/sessions/transparence/garde-des-sceaux/{sessionId}/rapports';
};

export type ListMembreSessionRapportsResponses = {
    200: ListedMembreSessionRapportsDto;
};

export type ListMembreSessionRapportsResponse = ListMembreSessionRapportsResponses[keyof ListMembreSessionRapportsResponses];

export type SearchPropositionMembresRapportData = {
    body?: never;
    path: {
        userId: string;
        sessionId: string;
        propositionId: string;
    };
    query?: never;
    url: '/api/membres/v1/{userId}/sessions/transparence/garde-des-sceaux/{sessionId}/propositions/{propositionId}/rapports';
};

export type SearchPropositionMembresRapportResponses = {
    200: FoundPropositionMembresRapportDto;
};

export type SearchPropositionMembresRapportResponse = SearchPropositionMembresRapportResponses[keyof SearchPropositionMembresRapportResponses];

export type AttachFilesData = {
    body: AttachRapportFileDto;
    path: {
        rapportId: string;
    };
    query: {
        usage: 'ATTACHMENT' | 'EMBEDDED_SCREENSHOT';
    };
    url: '/api/rapports/v2/{rapportId}/files';
};

export type AttachFilesResponses = {
    204: void;
};

export type AttachFilesResponse = AttachFilesResponses[keyof AttachFilesResponses];

export type DetachAttachmentData = {
    body?: never;
    path: {
        rapportId: string;
        fileId: string;
    };
    query?: never;
    url: '/api/rapports/v2/{rapportId}/files/{fileId}';
};

export type DetachAttachmentResponses = {
    204: void;
};

export type DetachAttachmentResponse = DetachAttachmentResponses[keyof DetachAttachmentResponses];

export type AttachScreenshotsData = {
    body: AttachScreenshotsDto;
    path: {
        rapportId: string;
    };
    query?: never;
    url: '/api/rapports/v2/{rapportId}/screenshots';
};

export type AttachScreenshotsResponses = {
    200: AttachedScreenshotsDto;
};

export type AttachScreenshotsResponse = AttachScreenshotsResponses[keyof AttachScreenshotsResponses];

export type GetAttachmentUrlData = {
    body?: never;
    path: {
        rapportId: string;
        fileId: string;
    };
    query?: never;
    url: '/api/rapports/v2/{rapportId}/files/{fileId}/url';
};

export type GetAttachmentUrlResponses = {
    200: GeneratedRapportAttachmentUrlDto;
};

export type GetAttachmentUrlResponse = GetAttachmentUrlResponses[keyof GetAttachmentUrlResponses];

export type DetailRapportData = {
    body?: never;
    path: {
        rapportId: string;
    };
    query?: never;
    url: '/api/rapports/v2/{rapportId}';
};

export type DetailRapportResponses = {
    200: DetailedRapportDto;
};

export type DetailRapportResponse = DetailRapportResponses[keyof DetailRapportResponses];

export type UpdateRapportData = {
    body: UpdateRapportDto;
    path: {
        rapportId: string;
    };
    query?: never;
    url: '/api/rapports/v2/{rapportId}';
};

export type UpdateRapportResponses = {
    204: void;
};

export type UpdateRapportResponse = UpdateRapportResponses[keyof UpdateRapportResponses];

export type ListArchivedSessionsData = {
    body?: never;
    path?: never;
    query?: {
        formations?: Array<'SIEGE' | 'PARQUET'>;
        search?: string;
        sortBy?: 'archivedAt' | 'date';
        /**
         * 'true' sorts from the highest value
         */
        sortDesc?: string | boolean;
        limit?: number;
        page?: number;
    };
    url: '/api/archived-sessions/v1';
};

export type ListArchivedSessionsResponses = {
    200: ListedArchivedSessionsDto;
};

export type ListArchivedSessionsResponse = ListArchivedSessionsResponses[keyof ListArchivedSessionsResponses];

export type ListMembreSessionsData = {
    body?: never;
    path: {
        userId: string;
    };
    query?: never;
    url: '/api/membres/v1/{userId}/sessions/transparence/garde-des-sceaux';
};

export type ListMembreSessionsResponses = {
    200: ListedMembreSessionsDto;
};

export type ListMembreSessionsResponse = ListMembreSessionsResponses[keyof ListMembreSessionsResponses];

export type WritePropositionMembreMemoData = {
    body: WritePropositionMembreMemoDto;
    path: {
        userId: string;
        sessionId: string;
        propositionId: string;
    };
    query?: never;
    url: '/api/membres/v1/{userId}/sessions/transparence/garde-des-sceaux/{sessionId}/propositions/{propositionId}/memo';
};

export type WritePropositionMembreMemoResponses = {
    204: void;
};

export type WritePropositionMembreMemoResponse = WritePropositionMembreMemoResponses[keyof WritePropositionMembreMemoResponses];

export type ListSessionsOfTypeGardeDesSceauxData = {
    body?: never;
    path?: never;
    query?: {
        formations?: Array<'SIEGE' | 'PARQUET'>;
        search?: string;
        sortBy?: 'date' | 'dueDate';
        /**
         * 'true' sorts from the highest value
         */
        sortDesc?: string | boolean;
        limit?: number;
        page?: number;
    };
    url: '/api/sessions/v2/garde-des-sceaux';
};

export type ListSessionsOfTypeGardeDesSceauxResponses = {
    200: ListedSessionsDto;
};

export type ListSessionsOfTypeGardeDesSceauxResponse = ListSessionsOfTypeGardeDesSceauxResponses[keyof ListSessionsOfTypeGardeDesSceauxResponses];

export type CountUsersNewSessionsData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/sessions/v2/new/count';
};

export type CountUsersNewSessionsResponses = {
    200: CountUsersNewSessionsDto;
};

export type CountUsersNewSessionsResponse = CountUsersNewSessionsResponses[keyof CountUsersNewSessionsResponses];

export type ValidateSessionData = {
    body?: never;
    path: {
        sessionId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/validation';
};

export type ValidateSessionResponses = {
    204: void;
};

export type ValidateSessionResponse = ValidateSessionResponses[keyof ValidateSessionResponses];

export type ArchiveSessionData = {
    body?: never;
    path: {
        sessionId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/archive';
};

export type ArchiveSessionResponses = {
    204: void;
};

export type ArchiveSessionResponse = ArchiveSessionResponses[keyof ArchiveSessionResponses];

export type DetailSessionCommentData = {
    body?: never;
    path: {
        sessionId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/comment';
};

export type DetailSessionCommentResponses = {
    200: DetailedSessionCommentDto;
};

export type DetailSessionCommentResponse = DetailSessionCommentResponses[keyof DetailSessionCommentResponses];

export type WriteSessionCommentData = {
    body: WriteSessionCommentDto;
    path: {
        sessionId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/comment';
};

export type WriteSessionCommentResponses = {
    204: void;
};

export type WriteSessionCommentResponse = WriteSessionCommentResponses[keyof WriteSessionCommentResponses];

export type CreateSessionFromLodamData = {
    body: ImportSessionFromLodamXlsxDto;
    path?: never;
    query?: never;
    url: '/api/sessions/v2/lodam';
};

export type CreateSessionFromLodamResponses = {
    201: CreatedSessionDto;
};

export type CreateSessionFromLodamResponse = CreateSessionFromLodamResponses[keyof CreateSessionFromLodamResponses];

export type AffectRapporteursData = {
    body: AffectRapporteursDto;
    path: {
        sessionId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/propositions/rapporteurs';
};

export type AffectRapporteursResponses = {
    204: void;
};

export type AffectRapporteursResponse = AffectRapporteursResponses[keyof AffectRapporteursResponses];

export type UpdatePropositionsPrioritesData = {
    body: UpdatePropositionsPrioritesDto;
    path: {
        sessionId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/propositions/priorites';
};

export type UpdatePropositionsPrioritesResponses = {
    204: void;
};

export type UpdatePropositionsPrioritesResponse = UpdatePropositionsPrioritesResponses[keyof UpdatePropositionsPrioritesResponses];

export type ListPropositionsAsExcelData = {
    body?: never;
    path: {
        sessionId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/propositions.xlsx';
};

export type ListPropositionsAsExcelResponses = {
    200: unknown;
};

export type ListSessionAuditionsAsExcelData = {
    body?: never;
    path: {
        sessionId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/auditions.xlsx';
};

export type ListSessionAuditionsAsExcelResponses = {
    200: unknown;
};

export type PublishSessionAuditionsData = {
    body?: never;
    path: {
        sessionId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/auditions/publications';
};

export type PublishSessionAuditionsResponses = {
    204: void;
};

export type PublishSessionAuditionsResponse = PublishSessionAuditionsResponses[keyof PublishSessionAuditionsResponses];

export type DetailLastSessionAuditionsPublicationData = {
    body?: never;
    path: {
        sessionId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/auditions/publications/last';
};

export type DetailLastSessionAuditionsPublicationResponses = {
    200: DetailedAuditionsPublicationDto;
};

export type DetailLastSessionAuditionsPublicationResponse = DetailLastSessionAuditionsPublicationResponses[keyof DetailLastSessionAuditionsPublicationResponses];

export type CountSessionAuditionsData = {
    body?: never;
    path: {
        sessionId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/auditions/counts';
};

export type CountSessionAuditionsResponses = {
    200: CountedSessionAuditionsDto;
};

export type CountSessionAuditionsResponse = CountSessionAuditionsResponses[keyof CountSessionAuditionsResponses];

export type ListSessionAuditionsData = {
    body?: never;
    path: {
        sessionId: string;
    };
    query?: {
        rapporteurIds?: Array<string | null>;
        search?: string;
        sortBy?: 'auditionDate';
        /**
         * 'true' sorts from the highest value
         */
        sortDesc?: string | boolean;
        limit?: number;
        page?: number;
    };
    url: '/api/sessions/v2/{sessionId}/auditions';
};

export type ListSessionAuditionsResponses = {
    200: ListedSessionAuditionsDto;
};

export type ListSessionAuditionsResponse = ListSessionAuditionsResponses[keyof ListSessionAuditionsResponses];

export type ListMissingEvaluationsAsExcelData = {
    body?: never;
    path: {
        sessionId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/propositions/missing-evaluations.xlsx';
};

export type ListMissingEvaluationsAsExcelResponses = {
    200: unknown;
};

export type ListPropositionsData = {
    body?: never;
    path: {
        sessionId: string;
    };
    query?: {
        sortBy?: 'propositionNumber' | 'name' | 'targetedPoste' | 'targetedGrade';
        issues?: string;
        priorites?: Array<'ETOILE' | 'OUTRE_MER' | 'PROFILE' | 'null'>;
        rapporteurIds?: Array<string | null>;
        propositionIds?: Array<string>;
        search?: string;
        missingEvaluation?: string | boolean;
        /**
         * 'true' sorts from the highest value
         */
        sortDesc?: string | boolean;
        limit?: number;
        page?: number;
    };
    url: '/api/sessions/v2/{sessionId}/propositions';
};

export type ListPropositionsResponses = {
    200: PaginatedPropositions;
};

export type ListPropositionsResponse = ListPropositionsResponses[keyof ListPropositionsResponses];

export type DetailAffectationHistoryData = {
    body?: never;
    path: {
        sessionId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/propositions/rapporteurs/versions/history';
};

export type DetailAffectationHistoryResponses = {
    200: DetailedAffectationHistoryDto;
};

export type DetailAffectationHistoryResponse = DetailAffectationHistoryResponses[keyof DetailAffectationHistoryResponses];

export type CountUnaffectedPropositionsData = {
    body?: never;
    path: {
        sessionId: string;
    };
    query?: {
        propositionIds?: string;
    };
    url: '/api/sessions/v2/{sessionId}/propositions/rapporteurs/versions/last/unaffected-count';
};

export type CountUnaffectedPropositionsResponses = {
    200: CountedUnaffectedPropositionsDto;
};

export type CountUnaffectedPropositionsResponse = CountUnaffectedPropositionsResponses[keyof CountUnaffectedPropositionsResponses];

export type CountPropositionsByStatusData = {
    body?: never;
    path: {
        sessionId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/propositions/status-counts';
};

export type CountPropositionsByStatusResponses = {
    200: PropositionsStatusCountDto;
};

export type CountPropositionsByStatusResponse = CountPropositionsByStatusResponses[keyof CountPropositionsByStatusResponses];

export type ListCurrentlyAffectedRapporteursData = {
    body?: never;
    path: {
        sessionId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/propositions/rapporteurs/versions/last/membres';
};

export type ListCurrentlyAffectedRapporteursResponses = {
    200: ListedCurrentlyAffectedRapporteursDto;
};

export type ListCurrentlyAffectedRapporteursResponse = ListCurrentlyAffectedRapporteursResponses[keyof ListCurrentlyAffectedRapporteursResponses];

export type PublishSessionAffectationsVersionData = {
    body?: never;
    path: {
        sessionId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/propositions/rapporteurs/versions';
};

export type PublishSessionAffectationsVersionResponses = {
    204: void;
};

export type PublishSessionAffectationsVersionResponse = PublishSessionAffectationsVersionResponses[keyof PublishSessionAffectationsVersionResponses];

export type AutoAffectationData = {
    body: AutoAffectationDto;
    path: {
        sessionId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/auto-affectation';
};

export type AutoAffectationResponses = {
    204: void;
};

export type AutoAffectationResponse = AutoAffectationResponses[keyof AutoAffectationResponses];

export type UpdatePropositionCommentData = {
    body: UpdateCommentDto;
    path: {
        sessionId: string;
        propositionId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/propositions/{propositionId}/comment';
};

export type UpdatePropositionCommentResponses = {
    204: void;
};

export type UpdatePropositionCommentResponse = UpdatePropositionCommentResponses[keyof UpdatePropositionCommentResponses];

export type UpdatePropositionMissingEvaluationData = {
    body: UpdateMissingEvaluationDto;
    path: {
        sessionId: string;
        propositionId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/propositions/{propositionId}/missing-evaluation';
};

export type UpdatePropositionMissingEvaluationResponses = {
    204: void;
};

export type UpdatePropositionMissingEvaluationResponse = UpdatePropositionMissingEvaluationResponses[keyof UpdatePropositionMissingEvaluationResponses];

export type UpdatePropositionMissingEvaluationCommentData = {
    body: UpdateMissingEvaluationCommentDto;
    path: {
        sessionId: string;
        propositionId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/propositions/{propositionId}/missing-evaluation/comment';
};

export type UpdatePropositionMissingEvaluationCommentResponses = {
    204: void;
};

export type UpdatePropositionMissingEvaluationCommentResponse = UpdatePropositionMissingEvaluationCommentResponses[keyof UpdatePropositionMissingEvaluationCommentResponses];

export type UpdateMembresDeportesData = {
    body: UpdateMembresDeportesDto;
    path: {
        sessionId: string;
        propositionId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/propositions/{propositionId}/membres-deportes';
};

export type UpdateMembresDeportesResponses = {
    200: UpdatedMembresDeportesDto;
};

export type UpdateMembresDeportesResponse = UpdateMembresDeportesResponses[keyof UpdateMembresDeportesResponses];

export type UpdatePropositionsMembresDeportesData = {
    body: UpdatePropositionsMembresDeportesDto;
    path: {
        sessionId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/propositions/membres-deportes';
};

export type UpdatePropositionsMembresDeportesResponses = {
    204: void;
};

export type UpdatePropositionsMembresDeportesResponse = UpdatePropositionsMembresDeportesResponses[keyof UpdatePropositionsMembresDeportesResponses];

export type DetailPropositionAuditionHistoryData = {
    body?: never;
    path: {
        sessionId: string;
        propositionId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/propositions/{propositionId}/audition/history';
};

export type DetailPropositionAuditionHistoryResponses = {
    200: DetailedPropositionAuditionHistoryDto;
};

export type DetailPropositionAuditionHistoryResponse = DetailPropositionAuditionHistoryResponses[keyof DetailPropositionAuditionHistoryResponses];

export type UpdatePropositionAuditionRequestData = {
    body: UpdateAuditionRequestDto;
    path: {
        sessionId: string;
        propositionId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/propositions/{propositionId}/audition/request';
};

export type UpdatePropositionAuditionRequestResponses = {
    204: void;
};

export type UpdatePropositionAuditionRequestResponse = UpdatePropositionAuditionRequestResponses[keyof UpdatePropositionAuditionRequestResponses];

export type UpdatePropositionAuditionDateData = {
    body: UpdateAuditionDateDto;
    path: {
        sessionId: string;
        propositionId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/propositions/{propositionId}/audition/schedule';
};

export type UpdatePropositionAuditionDateResponses = {
    204: void;
};

export type UpdatePropositionAuditionDateResponse = UpdatePropositionAuditionDateResponses[keyof UpdatePropositionAuditionDateResponses];

export type DefineIssuePropositionsData = {
    body: DefineIssuePropositionsDto;
    path: {
        sessionId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/propositions/issue';
};

export type DefineIssuePropositionsResponses = {
    204: void;
};

export type DefineIssuePropositionsResponse = DefineIssuePropositionsResponses[keyof DefineIssuePropositionsResponses];

export type DefineIssuePropositionData = {
    body: DefineIssuePropositionDto;
    path: {
        sessionId: string;
        propositionId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/propositions/{propositionId}/issue';
};

export type DefineIssuePropositionResponses = {
    204: void;
};

export type DefineIssuePropositionResponse = DefineIssuePropositionResponses[keyof DefineIssuePropositionResponses];

export type HidePropositionAlertData = {
    body?: never;
    path: {
        sessionId: string;
        propositionId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/propositions/{propositionId}/alert';
};

export type HidePropositionAlertResponses = {
    204: void;
};

export type HidePropositionAlertResponse = HidePropositionAlertResponses[keyof HidePropositionAlertResponses];

export type UploadSessionAttachmentsData = {
    body: UploadSessionAttachmentsDto;
    path: {
        sessionId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/multiattachments';
};

export type UploadSessionAttachmentsResponses = {
    204: void;
};

export type UploadSessionAttachmentsResponse = UploadSessionAttachmentsResponses[keyof UploadSessionAttachmentsResponses];

export type RemoveSessionAttachmentData = {
    body?: never;
    path: {
        sessionId: string;
        fileId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/attachments/{fileId}';
};

export type RemoveSessionAttachmentResponses = {
    204: void;
};

export type RemoveSessionAttachmentResponse = RemoveSessionAttachmentResponses[keyof RemoveSessionAttachmentResponses];

export type CreateSessionAttachmentUrlData = {
    body?: never;
    path: {
        sessionId: string;
        fileId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/attachments/{fileId}';
};

export type CreateSessionAttachmentUrlResponses = {
    200: DetailedSessionAttachmentDto;
};

export type CreateSessionAttachmentUrlResponse = CreateSessionAttachmentUrlResponses[keyof CreateSessionAttachmentUrlResponses];

export type RenameSessionAttachmentData = {
    body: RenameAttachmentDto;
    path: {
        sessionId: string;
        fileId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/attachments/{fileId}';
};

export type RenameSessionAttachmentResponses = {
    204: void;
};

export type RenameSessionAttachmentResponse = RenameSessionAttachmentResponses[keyof RenameSessionAttachmentResponses];

export type ListSessionAttachmentsData = {
    body?: never;
    path: {
        sessionId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/attachments';
};

export type ListSessionAttachmentsResponses = {
    200: ListedSessionAttachmentDto;
};

export type ListSessionAttachmentsResponse = ListSessionAttachmentsResponses[keyof ListSessionAttachmentsResponses];

export type ListPropositionAttachmentsData = {
    body?: never;
    path: {
        sessionId: string;
        propositionId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/propositions/{propositionId}/attachments';
};

export type ListPropositionAttachmentsResponses = {
    200: ListedPropositionAttachmentDto;
};

export type ListPropositionAttachmentsResponse = ListPropositionAttachmentsResponses[keyof ListPropositionAttachmentsResponses];

export type UploadPropositionAttachmentsData = {
    body: UploadPropositionAttachmentsDto;
    path: {
        sessionId: string;
        propositionId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/propositions/{propositionId}/attachments';
};

export type UploadPropositionAttachmentsResponses = {
    204: void;
};

export type UploadPropositionAttachmentsResponse = UploadPropositionAttachmentsResponses[keyof UploadPropositionAttachmentsResponses];

export type RemovePropositionAttachmentData = {
    body?: never;
    path: {
        sessionId: string;
        propositionId: string;
        fileId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/propositions/{propositionId}/attachments/{fileId}';
};

export type RemovePropositionAttachmentResponses = {
    204: void;
};

export type RemovePropositionAttachmentResponse = RemovePropositionAttachmentResponses[keyof RemovePropositionAttachmentResponses];

export type CreatePropositionAttachmentUrlData = {
    body?: never;
    path: {
        sessionId: string;
        propositionId: string;
        fileId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/propositions/{propositionId}/attachments/{fileId}';
};

export type CreatePropositionAttachmentUrlResponses = {
    200: DetailedPropositionAttachmentDto;
};

export type CreatePropositionAttachmentUrlResponse = CreatePropositionAttachmentUrlResponses[keyof CreatePropositionAttachmentUrlResponses];

export type RenamePropositionAttachmentData = {
    body: RenameAttachmentDto;
    path: {
        sessionId: string;
        propositionId: string;
        fileId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/propositions/{propositionId}/attachments/{fileId}';
};

export type RenamePropositionAttachmentResponses = {
    204: void;
};

export type RenamePropositionAttachmentResponse = RenamePropositionAttachmentResponses[keyof RenamePropositionAttachmentResponses];

export type DetailPropositionData = {
    body?: never;
    path: {
        sessionId: string;
        propositionId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/propositions/{propositionId}';
};

export type DetailPropositionResponses = {
    200: DetailedPropositionDto;
};

export type DetailPropositionResponse = DetailPropositionResponses[keyof DetailPropositionResponses];

export type DeleteSessionData = {
    body?: never;
    path: {
        sessionId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}';
};

export type DeleteSessionResponses = {
    204: void;
};

export type DeleteSessionResponse = DeleteSessionResponses[keyof DeleteSessionResponses];

export type DetailsSessionData = {
    body?: never;
    path: {
        sessionId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}';
};

export type DetailsSessionResponses = {
    200: DetailedSessionDto;
};

export type DetailsSessionResponse = DetailsSessionResponses[keyof DetailsSessionResponses];

export type UpdateSessionData = {
    body: UpdateSessionDto;
    path: {
        sessionId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}';
};

export type UpdateSessionResponses = {
    204: void;
};

export type UpdateSessionResponse = UpdateSessionResponses[keyof UpdateSessionResponses];

export type GetLolfiMagistratUrlData = {
    body?: never;
    path: {
        sessionId: string;
        propositionId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/propositions/{propositionId}/lolfi-url';
};

export type GetLolfiMagistratUrlResponses = {
    200: LolfiMagistratUrlDto;
};

export type GetLolfiMagistratUrlResponse = GetLolfiMagistratUrlResponses[keyof GetLolfiMagistratUrlResponses];

export type DetailSyntheseData = {
    body?: never;
    path: {
        sessionId: string;
        propositionId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/propositions/{propositionId}/synthese';
};

export type DetailSyntheseResponses = {
    200: DetailedSyntheseDto;
};

export type DetailSyntheseResponse = DetailSyntheseResponses[keyof DetailSyntheseResponses];

export type CreateSyntheseData = {
    body?: never;
    path: {
        sessionId: string;
        propositionId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/propositions/{propositionId}/synthese';
};

export type CreateSyntheseResponses = {
    201: CreatedSyntheseDto;
};

export type CreateSyntheseResponse = CreateSyntheseResponses[keyof CreateSyntheseResponses];

export type DetachSyntheseFilesData = {
    body?: never;
    path: {
        sessionId: string;
        propositionId: string;
    };
    query?: {
        fileIds?: Array<string>;
    };
    url: '/api/sessions/v2/{sessionId}/propositions/{propositionId}/synthese/attachments';
};

export type DetachSyntheseFilesResponses = {
    204: void;
};

export type DetachSyntheseFilesResponse = DetachSyntheseFilesResponses[keyof DetachSyntheseFilesResponses];

export type AttachSyntheseFilesData = {
    body: AttachSyntheseFilesDto;
    path: {
        sessionId: string;
        propositionId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/propositions/{propositionId}/synthese/attachments';
};

export type AttachSyntheseFilesResponses = {
    204: void;
};

export type AttachSyntheseFilesResponse = AttachSyntheseFilesResponses[keyof AttachSyntheseFilesResponses];

export type RenameSyntheseAttachmentData = {
    body: RenameAttachmentDto;
    path: {
        sessionId: string;
        propositionId: string;
        fileId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/propositions/{propositionId}/synthese/attachments/{fileId}';
};

export type RenameSyntheseAttachmentResponses = {
    204: void;
};

export type RenameSyntheseAttachmentResponse = RenameSyntheseAttachmentResponses[keyof RenameSyntheseAttachmentResponses];

export type IncludeFilesInContentData = {
    body: IncludeFilesInSyntheseContentDto;
    path: {
        sessionId: string;
        propositionId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/propositions/{propositionId}/synthese/screenshots';
};

export type IncludeFilesInContentResponses = {
    200: IncludedFilesInSyntheseContentDto;
};

export type IncludeFilesInContentResponse = IncludeFilesInContentResponses[keyof IncludeFilesInContentResponses];

export type WriteSyntheseData = {
    body: WriteSyntheseContentDto;
    path: {
        sessionId: string;
        propositionId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/propositions/{propositionId}/synthese/content';
};

export type WriteSyntheseResponses = {
    204: void;
};

export type WriteSyntheseResponse = WriteSyntheseResponses[keyof WriteSyntheseResponses];

export type ListSyntheseReadersData = {
    body?: never;
    path: {
        sessionId: string;
        propositionId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/propositions/{propositionId}/synthese/readers';
};

export type ListSyntheseReadersResponses = {
    200: ListedSyntheseReadersDto;
};

export type ListSyntheseReadersResponse = ListSyntheseReadersResponses[keyof ListSyntheseReadersResponses];

export type UpdateSyntheseReadersListData = {
    body: UpdateSyntheseReadersListDto;
    path: {
        sessionId: string;
        propositionId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/propositions/{propositionId}/synthese/readers';
};

export type UpdateSyntheseReadersListResponses = {
    204: void;
};

export type UpdateSyntheseReadersListResponse = UpdateSyntheseReadersListResponses[keyof UpdateSyntheseReadersListResponses];

export type GenerateAttachmentPublicUrlData = {
    body?: never;
    path: {
        sessionId: string;
        propositionId: string;
        fileId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/propositions/{propositionId}/synthese/attachments/{fileId}/url';
};

export type GenerateAttachmentPublicUrlResponses = {
    200: GeneratedSyntheseAttachmentPublicUrlDto;
};

export type GenerateAttachmentPublicUrlResponse = GenerateAttachmentPublicUrlResponses[keyof GenerateAttachmentPublicUrlResponses];

export type ListMembresData = {
    body?: never;
    path?: never;
    query?: {
        formations?: Array<'COMMUN' | 'PARQUET' | 'SIEGE'>;
        search?: string;
        sortBy?: 'firstName' | 'lastName';
        sortDirection?: 'asc' | 'desc';
        statuses?: Array<'ACTIVE' | 'DEACTIVATED'>;
        limit?: number;
        page?: number;
    };
    url: '/api/membres/v1';
};

export type ListMembresResponses = {
    200: PaginatedMembreListItemDto;
};

export type ListMembresResponse = ListMembresResponses[keyof ListMembresResponses];

export type DetailsMembreData = {
    body?: never;
    path: {
        userId: string;
    };
    query?: never;
    url: '/api/membres/v1/{userId}';
};

export type DetailsMembreResponses = {
    200: DetailedMembreDto;
};

export type DetailsMembreResponse = DetailsMembreResponses[keyof DetailsMembreResponses];

export type ExcludeJuridictionsData = {
    body: ExcludeJuridictionsDto;
    path: {
        userId: string;
    };
    query?: never;
    url: '/api/membres/v1/{userId}/excluded-juridictions';
};

export type ExcludeJuridictionsResponses = {
    204: void;
};

export type ExcludeJuridictionsResponse = ExcludeJuridictionsResponses[keyof ExcludeJuridictionsResponses];

export type ExcludeMagistratsData = {
    body: ExcludeMagistratsDto;
    path: {
        userId: string;
    };
    query?: never;
    url: '/api/membres/v1/{userId}/excluded-magistrats';
};

export type ExcludeMagistratsResponses = {
    204: void;
};

export type ExcludeMagistratsResponse = ExcludeMagistratsResponses[keyof ExcludeMagistratsResponses];

export type UpdateTitreData = {
    body: UpdateMembreTitreDto;
    path: {
        userId: string;
    };
    query?: never;
    url: '/api/membres/v1/{userId}/titre';
};

export type UpdateTitreResponses = {
    204: void;
};

export type UpdateTitreResponse = UpdateTitreResponses[keyof UpdateTitreResponses];

export type SearchData = {
    body?: never;
    path?: never;
    query?: {
        search?: string;
        includeIds?: string;
    };
    url: '/api/juridictions/v1';
};

export type SearchResponses = {
    200: ListedJuridictions;
};

export type SearchResponse = SearchResponses[keyof SearchResponses];

export type IngestLolfiArchiveData = {
    body: {
        /**
         * a .zip archive, as is or encrypted in PGP or S/MIME
         */
        file: Blob | File;
    };
    path?: never;
    query?: never;
    url: '/api/ingest/v1/lolfi';
};

export type IngestLolfiArchiveResponses = {
    200: IngestedLolfiArchiveDto;
};

export type IngestLolfiArchiveResponse = IngestLolfiArchiveResponses[keyof IngestLolfiArchiveResponses];

export type ListJobsData = {
    body?: never;
    path?: never;
    query?: {
        statuses?: Array<JobStatusEnum>;
        limit?: number;
        page?: number;
    };
    url: '/api/jobs/v1';
};

export type ListJobsResponses = {
    200: PaginatedJobsDto;
};

export type ListJobsResponse = ListJobsResponses[keyof ListJobsResponses];

export type DetailsJobData = {
    body?: never;
    path: {
        jobId: number;
    };
    query?: never;
    url: '/api/jobs/v1/{jobId}';
};

export type DetailsJobResponses = {
    200: DetailedJobDto;
};

export type DetailsJobResponse = DetailsJobResponses[keyof DetailsJobResponses];

export type ListSecretairesDeSeanceData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/docs/v1/secretaires-de-seance';
};

export type ListSecretairesDeSeanceResponses = {
    200: ListedSecretairesDeSeanceDto;
};

export type ListSecretairesDeSeanceResponse = ListSecretairesDeSeanceResponses[keyof ListSecretairesDeSeanceResponses];

export type SearchRepresentantDsjData = {
    body?: never;
    path?: never;
    query?: {
        search?: string;
    };
    url: '/api/docs/v1/representants-dsj';
};

export type SearchRepresentantDsjResponses = {
    200: FoundRepresentantsDsjDto;
};

export type SearchRepresentantDsjResponse = SearchRepresentantDsjResponses[keyof SearchRepresentantDsjResponses];

export type CreateRepresentantDsjData = {
    body: CreateRepresentantDsjDto;
    path?: never;
    query?: never;
    url: '/api/docs/v1/representants-dsj';
};

export type CreateRepresentantDsjResponses = {
    201: CreatedRepresentantDsjDto;
};

export type CreateRepresentantDsjResponse = CreateRepresentantDsjResponses[keyof CreateRepresentantDsjResponses];

export type FindDocsMembresData = {
    body?: never;
    path?: never;
    query: {
        formation: 'SIEGE' | 'PARQUET';
        includeIds?: Array<string>;
    };
    url: '/api/docs/v1/membres';
};

export type FindDocsMembresResponses = {
    200: FoundDocsMembresDto;
};

export type FindDocsMembresResponse = FindDocsMembresResponses[keyof FindDocsMembresResponses];

export type FindSessionDocsData = {
    body?: never;
    path: {
        sessionId: string;
    };
    query?: never;
    url: '/api/docs/v1/sessions/{sessionId}/docs';
};

export type FindSessionDocsResponses = {
    200: FoundSessionDocsDto;
};

export type FindSessionDocsResponse = FindSessionDocsResponses[keyof FindSessionDocsResponses];

export type IsSessionReadyForDocGenerationData = {
    body?: never;
    path: {
        sessionId: string;
    };
    query?: never;
    url: '/api/docs/v1/sessions/{sessionId}/readiness';
};

export type IsSessionReadyForDocGenerationResponses = {
    200: DocGenerationSessionReadinessDto;
};

export type IsSessionReadyForDocGenerationResponse = IsSessionReadyForDocGenerationResponses[keyof IsSessionReadyForDocGenerationResponses];

export type FindOrdreDuJourPropositionsData = {
    body?: never;
    path: {
        sessionId: string;
    };
    query?: never;
    url: '/api/docs/v1/sessions/{sessionId}/propositions';
};

export type FindOrdreDuJourPropositionsResponses = {
    200: FoundOrdreDuJourPropositions;
};

export type FindOrdreDuJourPropositionsResponse = FindOrdreDuJourPropositionsResponses[keyof FindOrdreDuJourPropositionsResponses];

export type CreateOrdreDuJourData = {
    body: CreateOrUpdateOrdreDuJourDto;
    path: {
        sessionId: string;
    };
    query?: never;
    url: '/api/docs/v1/sessions/{sessionId}/ordres-du-jour';
};

export type CreateOrdreDuJourResponses = {
    201: CreatedOrdreDuJourDto;
};

export type CreateOrdreDuJourResponse = CreateOrdreDuJourResponses[keyof CreateOrdreDuJourResponses];

export type UpdateOrdreDuJourMetadataData = {
    body: UpdateOrdreDuJourMetadataDto;
    path: {
        ordreDuJourId: string;
    };
    query?: never;
    url: '/api/docs/v1/ordres-du-jour/{ordreDuJourId}/metadata';
};

export type UpdateOrdreDuJourMetadataResponses = {
    204: void;
};

export type UpdateOrdreDuJourMetadataResponse = UpdateOrdreDuJourMetadataResponses[keyof UpdateOrdreDuJourMetadataResponses];

export type DetailsOrdreDuJourPropositionsData = {
    body?: never;
    path: {
        ordreDuJourId: string;
    };
    query?: never;
    url: '/api/docs/v1/ordres-du-jour/{ordreDuJourId}/propositions';
};

export type DetailsOrdreDuJourPropositionsResponses = {
    200: DetailedOrdreDuJourPropositionsDto;
};

export type DetailsOrdreDuJourPropositionsResponse = DetailsOrdreDuJourPropositionsResponses[keyof DetailsOrdreDuJourPropositionsResponses];

export type UpdateOrdreDuJourPropositionsData = {
    body: UpdateOrdreDuJourPropositionsDto;
    path: {
        ordreDuJourId: string;
    };
    query?: never;
    url: '/api/docs/v1/ordres-du-jour/{ordreDuJourId}/propositions';
};

export type UpdateOrdreDuJourPropositionsResponses = {
    204: void;
};

export type UpdateOrdreDuJourPropositionsResponse = UpdateOrdreDuJourPropositionsResponses[keyof UpdateOrdreDuJourPropositionsResponses];

export type DetailsSessionOrdreDuJourData = {
    body?: never;
    path: {
        sessionId: string;
        ordreDuJourId: string;
    };
    query?: never;
    url: '/api/docs/v1/sessions/{sessionId}/ordres-du-jour/{ordreDuJourId}';
};

export type DetailsSessionOrdreDuJourResponses = {
    200: DetailedSessionOrdreDuJour;
};

export type DetailsSessionOrdreDuJourResponse = DetailsSessionOrdreDuJourResponses[keyof DetailsSessionOrdreDuJourResponses];

export type GenerateOrdreDuJourHtmlData = {
    body?: never;
    path: {
        ordreDuJourId: string;
    };
    query?: never;
    url: '/api/docs/v1/ordres-du-jour/{ordreDuJourId}.html';
};

export type GenerateOrdreDuJourHtmlResponses = {
    200: unknown;
};

export type DeleteOrdreDuJourData = {
    body?: never;
    path: {
        ordreDuJourId: string;
    };
    query?: never;
    url: '/api/docs/v1/ordres-du-jour/{ordreDuJourId}';
};

export type DeleteOrdreDuJourResponses = {
    204: void;
};

export type DeleteOrdreDuJourResponse = DeleteOrdreDuJourResponses[keyof DeleteOrdreDuJourResponses];

export type DetailsOrdreDuJourMetadataData = {
    body?: never;
    path: {
        ordreDuJourId: string;
    };
    query?: never;
    url: '/api/docs/v1/ordres-du-jour/{ordreDuJourId}';
};

export type DetailsOrdreDuJourMetadataResponses = {
    200: DetailedOrdreDuJourMetadata;
};

export type DetailsOrdreDuJourMetadataResponse = DetailsOrdreDuJourMetadataResponses[keyof DetailsOrdreDuJourMetadataResponses];

export type DetailsOrdreDuJourDocumentBlocksData = {
    body?: never;
    path: {
        ordreDuJourId: string;
    };
    query?: never;
    url: '/api/docs/v1/ordres-du-jour/{ordreDuJourId}/blocks';
};

export type DetailsOrdreDuJourDocumentBlocksResponses = {
    200: DetailedOrdreDuJourDocumentBlocksDto;
};

export type DetailsOrdreDuJourDocumentBlocksResponse = DetailsOrdreDuJourDocumentBlocksResponses[keyof DetailsOrdreDuJourDocumentBlocksResponses];

export type ResetOrdreDuJourPropositionBlockData = {
    body?: never;
    path: {
        ordreDuJourId: string;
        propositionId: string;
    };
    query?: never;
    url: '/api/docs/v1/ordres-du-jour/{ordreDuJourId}/blocks/propositions/{propositionId}';
};

export type ResetOrdreDuJourPropositionBlockResponses = {
    204: void;
};

export type ResetOrdreDuJourPropositionBlockResponse = ResetOrdreDuJourPropositionBlockResponses[keyof ResetOrdreDuJourPropositionBlockResponses];

export type EditOrdreDuJourPropositionBlockData = {
    body: EditOrdreDuJourPropositionBlockDto;
    path: {
        ordreDuJourId: string;
        propositionId: string;
    };
    query?: never;
    url: '/api/docs/v1/ordres-du-jour/{ordreDuJourId}/blocks/propositions/{propositionId}';
};

export type EditOrdreDuJourPropositionBlockResponses = {
    204: void;
};

export type EditOrdreDuJourPropositionBlockResponse = EditOrdreDuJourPropositionBlockResponses[keyof EditOrdreDuJourPropositionBlockResponses];

export type ValidateOrdreDuJourData = {
    body?: never;
    path: {
        ordreDuJourId: string;
    };
    query?: never;
    url: '/api/docs/v1/ordres-du-jour/{ordreDuJourId}/validation';
};

export type ValidateOrdreDuJourResponses = {
    204: void;
};

export type ValidateOrdreDuJourResponse = ValidateOrdreDuJourResponses[keyof ValidateOrdreDuJourResponses];

export type DiscardOrdreDuJourDraftData = {
    body?: never;
    path: {
        ordreDuJourId: string;
    };
    query?: never;
    url: '/api/docs/v1/ordres-du-jour/{ordreDuJourId}/draft';
};

export type DiscardOrdreDuJourDraftResponses = {
    204: void;
};

export type DiscardOrdreDuJourDraftResponse = DiscardOrdreDuJourDraftResponses[keyof DiscardOrdreDuJourDraftResponses];

export type DetailsSessionProcesVerbalData = {
    body?: never;
    path: {
        sessionId: string;
        procesVerbalId: string;
    };
    query?: never;
    url: '/api/docs/v1/sessions/{sessionId}/proces-verbaux/{procesVerbalId}';
};

export type DetailsSessionProcesVerbalResponses = {
    200: DetailedSessionProcesVerbalDto;
};

export type DetailsSessionProcesVerbalResponse = DetailsSessionProcesVerbalResponses[keyof DetailsSessionProcesVerbalResponses];

export type CreateProcesVerbalData = {
    body: CreateProcesVerbalDto;
    path: {
        sessionId: string;
    };
    query?: never;
    url: '/api/docs/v1/sessions/{sessionId}/proces-verbaux';
};

export type CreateProcesVerbalResponses = {
    201: CreatedProcesVerbalDto;
};

export type CreateProcesVerbalResponse = CreateProcesVerbalResponses[keyof CreateProcesVerbalResponses];

export type ListOrdresDuJourForNewProcesVerbalData = {
    body?: never;
    path: {
        sessionId: string;
    };
    query?: {
        ignoreProcesVerbalId?: string;
    };
    url: '/api/docs/v1/sessions/{sessionId}/new-proces-verbaux/ordres-du-jour';
};

export type ListOrdresDuJourForNewProcesVerbalResponses = {
    200: FoundOrdresDuJourDto;
};

export type ListOrdresDuJourForNewProcesVerbalResponse = ListOrdresDuJourForNewProcesVerbalResponses[keyof ListOrdresDuJourForNewProcesVerbalResponses];

export type GenerateProcesVerbalHtmlData = {
    body?: never;
    path: {
        procesVerbalId: string;
    };
    query?: never;
    url: '/api/docs/v1/proces-verbaux/{procesVerbalId}.html';
};

export type GenerateProcesVerbalHtmlResponses = {
    200: unknown;
};

export type DeleteProcesVerbalData = {
    body?: never;
    path: {
        procesVerbalId: string;
    };
    query?: never;
    url: '/api/docs/v1/proces-verbaux/{procesVerbalId}';
};

export type DeleteProcesVerbalResponses = {
    204: void;
};

export type DeleteProcesVerbalResponse = DeleteProcesVerbalResponses[keyof DeleteProcesVerbalResponses];

export type DetailsProcesVerbalData = {
    body?: never;
    path: {
        procesVerbalId: string;
    };
    query?: never;
    url: '/api/docs/v1/proces-verbaux/{procesVerbalId}';
};

export type DetailsProcesVerbalResponses = {
    200: DetailedProcesVerbalMetadataDto;
};

export type DetailsProcesVerbalResponse = DetailsProcesVerbalResponses[keyof DetailsProcesVerbalResponses];

export type UpdateProcesVerbalData = {
    body: UpdateProcesVerbalDto;
    path: {
        procesVerbalId: string;
    };
    query?: never;
    url: '/api/docs/v1/proces-verbaux/{procesVerbalId}';
};

export type UpdateProcesVerbalResponses = {
    204: void;
};

export type UpdateProcesVerbalResponse = UpdateProcesVerbalResponses[keyof UpdateProcesVerbalResponses];

export type ValidateProcesVerbalData = {
    body?: never;
    path: {
        procesVerbalId: string;
    };
    query?: never;
    url: '/api/docs/v1/proces-verbaux/{procesVerbalId}/validation';
};

export type ValidateProcesVerbalResponses = {
    204: void;
};

export type ValidateProcesVerbalResponse = ValidateProcesVerbalResponses[keyof ValidateProcesVerbalResponses];

export type DiscardProcesVerbalDraftData = {
    body?: never;
    path: {
        procesVerbalId: string;
    };
    query?: never;
    url: '/api/docs/v1/proces-verbaux/{procesVerbalId}/draft';
};

export type DiscardProcesVerbalDraftResponses = {
    204: void;
};

export type DiscardProcesVerbalDraftResponse = DiscardProcesVerbalDraftResponses[keyof DiscardProcesVerbalDraftResponses];

export type DetailsProcesVerbalDocumentData = {
    body?: never;
    path: {
        procesVerbalId: string;
    };
    query?: never;
    url: '/api/docs/v1/proces-verbaux/{procesVerbalId}/blocks';
};

export type DetailsProcesVerbalDocumentResponses = {
    200: DetailedProcesVerbalDocumentDto;
};

export type DetailsProcesVerbalDocumentResponse = DetailsProcesVerbalDocumentResponses[keyof DetailsProcesVerbalDocumentResponses];

export type ResetProcesVerbalIntroData = {
    body?: never;
    path: {
        procesVerbalId: string;
    };
    query?: never;
    url: '/api/docs/v1/proces-verbaux/{procesVerbalId}/blocks/intro';
};

export type ResetProcesVerbalIntroResponses = {
    204: void;
};

export type ResetProcesVerbalIntroResponse = ResetProcesVerbalIntroResponses[keyof ResetProcesVerbalIntroResponses];

export type EditProcesVerbalIntroData = {
    body: EditProcesVerbalBlockDto;
    path: {
        procesVerbalId: string;
    };
    query?: never;
    url: '/api/docs/v1/proces-verbaux/{procesVerbalId}/blocks/intro';
};

export type EditProcesVerbalIntroResponses = {
    204: void;
};

export type EditProcesVerbalIntroResponse = EditProcesVerbalIntroResponses[keyof EditProcesVerbalIntroResponses];

export type ResetProcesVerbalConclusionData = {
    body?: never;
    path: {
        procesVerbalId: string;
    };
    query?: never;
    url: '/api/docs/v1/proces-verbaux/{procesVerbalId}/blocks/conclusion';
};

export type ResetProcesVerbalConclusionResponses = {
    204: void;
};

export type ResetProcesVerbalConclusionResponse = ResetProcesVerbalConclusionResponses[keyof ResetProcesVerbalConclusionResponses];

export type EditProcesVerbalConclusionData = {
    body: EditProcesVerbalBlockDto;
    path: {
        procesVerbalId: string;
    };
    query?: never;
    url: '/api/docs/v1/proces-verbaux/{procesVerbalId}/blocks/conclusion';
};

export type EditProcesVerbalConclusionResponses = {
    204: void;
};

export type EditProcesVerbalConclusionResponse = EditProcesVerbalConclusionResponses[keyof EditProcesVerbalConclusionResponses];

export type EditProcesVerbalSectionTitleData = {
    body: EditProcesVerbalSectionTitleDto;
    path: {
        procesVerbalId: string;
        issue: 'AVIS_NON_CONFORME_OU_DEFAVORABLE' | 'AVIS_CONFORME_OU_FAVORABLE' | 'RETRAIT' | 'SURSIS_A_STATUER';
    };
    query?: never;
    url: '/api/docs/v1/proces-verbaux/{procesVerbalId}/blocks/{issue}/title';
};

export type EditProcesVerbalSectionTitleResponses = {
    204: void;
};

export type EditProcesVerbalSectionTitleResponse = EditProcesVerbalSectionTitleResponses[keyof EditProcesVerbalSectionTitleResponses];

export type EditProcesVerbalSectionIntroData = {
    body: EditProcesVerbalSectionIntroBlockDto;
    path: {
        procesVerbalId: string;
        issue: 'AVIS_NON_CONFORME_OU_DEFAVORABLE' | 'AVIS_CONFORME_OU_FAVORABLE' | 'RETRAIT' | 'SURSIS_A_STATUER';
    };
    query?: never;
    url: '/api/docs/v1/proces-verbaux/{procesVerbalId}/blocks/{issue}/intro';
};

export type EditProcesVerbalSectionIntroResponses = {
    204: void;
};

export type EditProcesVerbalSectionIntroResponse = EditProcesVerbalSectionIntroResponses[keyof EditProcesVerbalSectionIntroResponses];

export type ResetProcesVerbalPropositionData = {
    body?: never;
    path: {
        procesVerbalId: string;
        propositionId: string;
    };
    query?: never;
    url: '/api/docs/v1/proces-verbaux/{procesVerbalId}/blocks/propositions/{propositionId}';
};

export type ResetProcesVerbalPropositionResponses = {
    204: void;
};

export type ResetProcesVerbalPropositionResponse = ResetProcesVerbalPropositionResponses[keyof ResetProcesVerbalPropositionResponses];

export type DeleteProcesVerbalPropositionNoteData = {
    body?: never;
    path: {
        procesVerbalId: string;
        propositionId: string;
    };
    query?: never;
    url: '/api/docs/v1/proces-verbaux/{procesVerbalId}/blocks/propositions/{propositionId}/note';
};

export type DeleteProcesVerbalPropositionNoteResponses = {
    204: void;
};

export type DeleteProcesVerbalPropositionNoteResponse = DeleteProcesVerbalPropositionNoteResponses[keyof DeleteProcesVerbalPropositionNoteResponses];

export type EditProcesVerbalPropositionNoteData = {
    body: EditProcesVerbalPropositionNoteDto;
    path: {
        procesVerbalId: string;
        propositionId: string;
    };
    query?: never;
    url: '/api/docs/v1/proces-verbaux/{procesVerbalId}/blocks/propositions/{propositionId}/note';
};

export type EditProcesVerbalPropositionNoteResponses = {
    200: EditedProcesVerbalPropositionNoteDto;
};

export type EditProcesVerbalPropositionNoteResponse = EditProcesVerbalPropositionNoteResponses[keyof EditProcesVerbalPropositionNoteResponses];

export type ResetProcesVerbalPropositionNoteData = {
    body?: never;
    path: {
        procesVerbalId: string;
        propositionId: string;
    };
    query?: never;
    url: '/api/docs/v1/proces-verbaux/{procesVerbalId}/blocks/propositions/{propositionId}/note/edition';
};

export type ResetProcesVerbalPropositionNoteResponses = {
    204: void;
};

export type ResetProcesVerbalPropositionNoteResponse = ResetProcesVerbalPropositionNoteResponses[keyof ResetProcesVerbalPropositionNoteResponses];

export type ListNoticeDeRestitutionOrdresDuJourData = {
    body?: never;
    path?: never;
    query?: {
        ignore?: string;
    };
    url: '/api/docs/v1/notices-de-restitution/ordres-du-jour';
};

export type ListNoticeDeRestitutionOrdresDuJourResponses = {
    200: FoundOrdresDuJourDto;
};

export type ListNoticeDeRestitutionOrdresDuJourResponse = ListNoticeDeRestitutionOrdresDuJourResponses[keyof ListNoticeDeRestitutionOrdresDuJourResponses];

export type GenerateNoticeDeRestitutionHtmlData = {
    body?: never;
    path: {
        noticeDeRestitutionId: string;
    };
    query?: never;
    url: '/api/docs/v1/notices-de-restitution/{noticeDeRestitutionId}.html';
};

export type GenerateNoticeDeRestitutionHtmlResponses = {
    default: unknown;
};

export type ValidateNoticeDeRestitutionData = {
    body?: never;
    path: {
        noticeDeRestitutionId: string;
    };
    query?: never;
    url: '/api/docs/v1/notices-de-restitution/{noticeDeRestitutionId}/validation';
};

export type ValidateNoticeDeRestitutionResponses = {
    204: void;
};

export type ValidateNoticeDeRestitutionResponse = ValidateNoticeDeRestitutionResponses[keyof ValidateNoticeDeRestitutionResponses];

export type ListNoticesDeRestitutionRestitueData = {
    body?: never;
    path?: never;
    query?: {
        limit?: number;
        page?: number;
    };
    url: '/api/docs/v1/notices-de-restitution/restituees';
};

export type ListNoticesDeRestitutionRestitueResponses = {
    200: ListedNoticesDeRestitutionRestitueDto;
};

export type ListNoticesDeRestitutionRestitueResponse = ListNoticesDeRestitutionRestitueResponses[keyof ListNoticesDeRestitutionRestitueResponses];

export type DeleteNoticeDeRestitutionData = {
    body?: never;
    path: {
        noticeDeRestitutionId: string;
    };
    query?: never;
    url: '/api/docs/v1/notices-de-restitution/{noticeDeRestitutionId}';
};

export type DeleteNoticeDeRestitutionResponses = {
    204: void;
};

export type DeleteNoticeDeRestitutionResponse = DeleteNoticeDeRestitutionResponses[keyof DeleteNoticeDeRestitutionResponses];

export type DetailsNoticeDeRestitutionMetadataData = {
    body?: never;
    path: {
        noticeDeRestitutionId: string;
    };
    query?: never;
    url: '/api/docs/v1/notices-de-restitution/{noticeDeRestitutionId}';
};

export type DetailsNoticeDeRestitutionMetadataResponses = {
    200: DetailedNoticeDeRestitutionMetadataDto;
};

export type DetailsNoticeDeRestitutionMetadataResponse = DetailsNoticeDeRestitutionMetadataResponses[keyof DetailsNoticeDeRestitutionMetadataResponses];

export type UpdateNoticeDeRestitutionData = {
    body: CreateOrUpdateNoticeDeRestitutionDto;
    path: {
        noticeDeRestitutionId: string;
    };
    query?: never;
    url: '/api/docs/v1/notices-de-restitution/{noticeDeRestitutionId}';
};

export type UpdateNoticeDeRestitutionResponses = {
    204: void;
};

export type UpdateNoticeDeRestitutionResponse = UpdateNoticeDeRestitutionResponses[keyof UpdateNoticeDeRestitutionResponses];

export type ListNoticesDeRestitutionARestituerData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/docs/v1/notices-de-restitution';
};

export type ListNoticesDeRestitutionARestituerResponses = {
    200: ListedNoticesDeRestitutionARestituerDto;
};

export type ListNoticesDeRestitutionARestituerResponse = ListNoticesDeRestitutionARestituerResponses[keyof ListNoticesDeRestitutionARestituerResponses];

export type CreateNoticeDeRestitutionData = {
    body: CreateOrUpdateNoticeDeRestitutionDto;
    path?: never;
    query?: never;
    url: '/api/docs/v1/notices-de-restitution';
};

export type CreateNoticeDeRestitutionResponses = {
    201: CreatedNoticeDeRestitutionDto;
};

export type CreateNoticeDeRestitutionResponse = CreateNoticeDeRestitutionResponses[keyof CreateNoticeDeRestitutionResponses];

export type DetailsNoticeDeRestitutionPdfDocumentData = {
    body?: never;
    path: {
        noticeDeRestitutionId: string;
    };
    query?: never;
    url: '/api/docs/v1/notices-de-restitution/{noticeDeRestitutionId}/url';
};

export type DetailsNoticeDeRestitutionPdfDocumentResponses = {
    200: DetailedNoticeDeRestitutionPdfDocumentDto;
};

export type DetailsNoticeDeRestitutionPdfDocumentResponse = DetailsNoticeDeRestitutionPdfDocumentResponses[keyof DetailsNoticeDeRestitutionPdfDocumentResponses];

export type UpdateNoticeDeRestitutionHtmlData = {
    body?: {
        html?: Blob | File;
    };
    path: {
        noticeDeRestitutionId: string;
    };
    query?: never;
    url: '/api/docs/v1/notices-de-restitution/{noticeDeRestitutionId}/html';
};

export type UpdateNoticeDeRestitutionHtmlResponses = {
    204: void;
};

export type UpdateNoticeDeRestitutionHtmlResponse = UpdateNoticeDeRestitutionHtmlResponses[keyof UpdateNoticeDeRestitutionHtmlResponses];

export type ResetNoticeDeRestitutionDocumentData = {
    body?: never;
    path: {
        noticeDeRestitutionId: string;
    };
    query?: never;
    url: '/api/docs/v1/notices-de-restitution/{noticeDeRestitutionId}/document';
};

export type ResetNoticeDeRestitutionDocumentResponses = {
    204: void;
};

export type ResetNoticeDeRestitutionDocumentResponse = ResetNoticeDeRestitutionDocumentResponses[keyof ResetNoticeDeRestitutionDocumentResponses];

export type CancelRestitutionData = {
    body?: never;
    path: {
        noticeDeRestitutionId: string;
    };
    query?: never;
    url: '/api/docs/v1/notices-de-restitution/{noticeDeRestitutionId}/restitution';
};

export type CancelRestitutionResponses = {
    204: void;
};

export type CancelRestitutionResponse = CancelRestitutionResponses[keyof CancelRestitutionResponses];

export type RestituerNoticeDeRestitutionData = {
    body: RestituerNoticeDeRestitutionDto;
    path: {
        noticeDeRestitutionId: string;
    };
    query?: never;
    url: '/api/docs/v1/notices-de-restitution/{noticeDeRestitutionId}/restitution';
};

export type RestituerNoticeDeRestitutionResponses = {
    204: void;
};

export type RestituerNoticeDeRestitutionResponse = RestituerNoticeDeRestitutionResponses[keyof RestituerNoticeDeRestitutionResponses];

export type SearchMagistratsData = {
    body?: never;
    path?: never;
    query?: {
        ignore?: string;
        search?: string;
        limit?: number;
        page?: number;
    };
    url: '/api/magistrats/v1';
};

export type SearchMagistratsResponses = {
    200: SearchMagistratsResponseDto;
};

export type SearchMagistratsResponse = SearchMagistratsResponses[keyof SearchMagistratsResponses];

export type ListUnrecognisedMagistratEmailsData = {
    body?: never;
    path?: never;
    query?: {
        sortBy?: 'email' | 'lastAttemptAt';
        /**
         * 'true' sorts from the highest value
         */
        sortDesc?: string | boolean;
        limit?: number;
        page?: number;
    };
    url: '/api/magistrats/v1/unrecognised-emails';
};

export type ListUnrecognisedMagistratEmailsResponses = {
    200: ListedUnrecognisedMagistratEmailsDto;
};

export type ListUnrecognisedMagistratEmailsResponse = ListUnrecognisedMagistratEmailsResponses[keyof ListUnrecognisedMagistratEmailsResponses];

export type AttachUnrecognisedMagistratEmailData = {
    body: AttachUnrecognisedMagistratEmailDto;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/magistrats/v1/unrecognised-emails/{id}/attachment';
};

export type AttachUnrecognisedMagistratEmailResponses = {
    204: void;
};

export type AttachUnrecognisedMagistratEmailResponse = AttachUnrecognisedMagistratEmailResponses[keyof AttachUnrecognisedMagistratEmailResponses];

export type DismissUnrecognisedMagistratEmailData = {
    body?: never;
    path: {
        id: string;
    };
    query?: never;
    url: '/api/magistrats/v1/unrecognised-emails/{id}';
};

export type DismissUnrecognisedMagistratEmailResponses = {
    204: void;
};

export type DismissUnrecognisedMagistratEmailResponse = DismissUnrecognisedMagistratEmailResponses[keyof DismissUnrecognisedMagistratEmailResponses];

export type DetailMagistratData = {
    body?: never;
    path: {
        magistratId: string;
    };
    query?: never;
    url: '/api/magistrats/v1/{magistratId}';
};

export type DetailMagistratResponses = {
    200: DetailedMagistratDto;
};

export type DetailMagistratResponse = DetailMagistratResponses[keyof DetailMagistratResponses];

export type ListMagistratEmailsData = {
    body?: never;
    path: {
        magistratId: string;
    };
    query?: never;
    url: '/api/magistrats/v1/{magistratId}/emails';
};

export type ListMagistratEmailsResponses = {
    200: ListedMagistratEmailsDto;
};

export type ListMagistratEmailsResponse = ListMagistratEmailsResponses[keyof ListMagistratEmailsResponses];

export type DetachMagistratEmailData = {
    body?: never;
    path: {
        magistratId: string;
        attachedEmailId: string;
    };
    query?: never;
    url: '/api/magistrats/v1/{magistratId}/emails/{attachedEmailId}';
};

export type DetachMagistratEmailResponses = {
    204: void;
};

export type DetachMagistratEmailResponse = DetachMagistratEmailResponses[keyof DetachMagistratEmailResponses];

export type ListMagistratPhoneNumbersData = {
    body?: never;
    path: {
        magistratId: string;
    };
    query?: never;
    url: '/api/magistrats/v1/{magistratId}/phone-numbers';
};

export type ListMagistratPhoneNumbersResponses = {
    200: ListedMagistratPhoneNumbersDto;
};

export type ListMagistratPhoneNumbersResponse = ListMagistratPhoneNumbersResponses[keyof ListMagistratPhoneNumbersResponses];

export type AddMagistratPhoneNumberData = {
    body: AddMagistratPhoneNumberDto;
    path: {
        magistratId: string;
    };
    query?: never;
    url: '/api/magistrats/v1/{magistratId}/phone-numbers';
};

export type AddMagistratPhoneNumberResponses = {
    204: void;
};

export type AddMagistratPhoneNumberResponse = AddMagistratPhoneNumberResponses[keyof AddMagistratPhoneNumberResponses];

export type DeleteMagistratPhoneNumberData = {
    body?: never;
    path: {
        magistratId: string;
        phoneNumberId: string;
    };
    query?: never;
    url: '/api/magistrats/v1/{magistratId}/phone-numbers/{phoneNumberId}';
};

export type DeleteMagistratPhoneNumberResponses = {
    204: void;
};

export type DeleteMagistratPhoneNumberResponse = DeleteMagistratPhoneNumberResponses[keyof DeleteMagistratPhoneNumberResponses];

export type UpdateMagistratPhoneNumberData = {
    body: UpdateMagistratPhoneNumberDto;
    path: {
        magistratId: string;
        phoneNumberId: string;
    };
    query?: never;
    url: '/api/magistrats/v1/{magistratId}/phone-numbers/{phoneNumberId}';
};

export type UpdateMagistratPhoneNumberResponses = {
    204: void;
};

export type UpdateMagistratPhoneNumberResponse = UpdateMagistratPhoneNumberResponses[keyof UpdateMagistratPhoneNumberResponses];

export type IdentifyMagistratData = {
    body: IdentifyMagistratDto;
    path?: never;
    query?: never;
    url: '/api/public/v1/magistrats/identification';
};

export type IdentifyMagistratErrors = {
    400: InvalidMagistratEmailDto;
    /**
     * Missing, unknown or expired token, or revoked client: ask for a new token
     */
    401: unknown;
    /**
     * The request comes from an IP, or asks for a route, the client is not allowed
     */
    403: unknown;
    /**
     * Too many calls within the minute
     */
    429: unknown;
};

export type IdentifyMagistratError = IdentifyMagistratErrors[keyof IdentifyMagistratErrors];

export type IdentifyMagistratResponses = {
    200: IdentifiedMagistratDto;
};

export type IdentifyMagistratResponse = IdentifyMagistratResponses[keyof IdentifyMagistratResponses];

export type FindMagistratStatusData = {
    body?: never;
    path: {
        magistratId: string;
    };
    query?: never;
    url: '/api/public/v1/magistrats/{magistratId}/status';
};

export type FindMagistratStatusErrors = {
    /**
     * The identifier is not a UUID
     */
    400: unknown;
    /**
     * Missing, unknown or expired token, or revoked client: ask for a new token
     */
    401: unknown;
    /**
     * The request comes from an IP, or asks for a route, the client is not allowed
     */
    403: unknown;
    /**
     * No _Magistrat_ has this identifier: its status could not be checked
     */
    404: unknown;
    /**
     * Too many calls within the minute
     */
    429: unknown;
};

export type FindMagistratStatusResponses = {
    200: FoundMagistratStatusDto;
};

export type FindMagistratStatusResponse = FindMagistratStatusResponses[keyof FindMagistratStatusResponses];

export type ListFollowedUpObservationsData = {
    body?: never;
    path?: never;
    query: {
        followUps?: string;
        search?: string;
        sessionStatuses?: string;
        sessionYears?: string;
        sortBy?: 'dateReception';
        trackingStatuses?: string;
        formation: 'SIEGE' | 'PARQUET';
        /**
         * 'true' sorts from the highest value
         */
        sortDesc?: string | boolean;
        limit?: number;
        page?: number;
    };
    url: '/api/observations/v1';
};

export type ListFollowedUpObservationsResponses = {
    200: ListedFollowedUpObservationsDto;
};

export type ListFollowedUpObservationsResponse = ListFollowedUpObservationsResponses[keyof ListFollowedUpObservationsResponses];

export type ListFollowedUpObservationsAsExcelData = {
    body?: never;
    path?: never;
    query?: {
        followUps?: string;
        search?: string;
        sessionStatuses?: string;
        sessionYears?: string;
        sortBy?: 'dateReception';
        trackingStatuses?: string;
        formation?: 'SIEGE' | 'PARQUET';
        /**
         * 'true' sorts from the highest value
         */
        sortDesc?: string | boolean;
    };
    url: '/api/observations/v1/export.xlsx';
};

export type ListFollowedUpObservationsAsExcelResponses = {
    200: unknown;
};

export type ListFollowedUpObservationSessionYearsData = {
    body?: never;
    path?: never;
    query: {
        formation: 'SIEGE' | 'PARQUET';
    };
    url: '/api/observations/v1/session-years';
};

export type ListFollowedUpObservationSessionYearsResponses = {
    200: ListedFollowedUpObservationSessionYearsDto;
};

export type ListFollowedUpObservationSessionYearsResponse = ListFollowedUpObservationSessionYearsResponses[keyof ListFollowedUpObservationSessionYearsResponses];

export type UpdateObservationBlockTrackingData = {
    body: UpdateObservationBlockTrackingDto;
    path: {
        sessionId: string;
        magistratId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/observation-blocks/{magistratId}/tracking';
};

export type UpdateObservationBlockTrackingResponses = {
    204: void;
};

export type UpdateObservationBlockTrackingResponse = UpdateObservationBlockTrackingResponses[keyof UpdateObservationBlockTrackingResponses];

export type ListObservationsData = {
    body?: never;
    path: {
        sessionId: string;
        propositionId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/propositions/{propositionId}/observations';
};

export type ListObservationsResponses = {
    200: ListObservationsResponseDto;
};

export type ListObservationsResponse = ListObservationsResponses[keyof ListObservationsResponses];

export type CreateObservationData = {
    body: CreateObservationDto;
    path: {
        sessionId: string;
        propositionId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/propositions/{propositionId}/observations';
};

export type CreateObservationResponses = {
    201: CreateObservationResponseDto;
};

export type CreateObservationResponse = CreateObservationResponses[keyof CreateObservationResponses];

export type DeleteObservationData = {
    body?: never;
    path: {
        sessionId: string;
        propositionId: string;
        observationId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/propositions/{propositionId}/observations/{observationId}';
};

export type DeleteObservationResponses = {
    204: void;
};

export type DeleteObservationResponse = DeleteObservationResponses[keyof DeleteObservationResponses];

export type GetObservationDetailsData = {
    body?: never;
    path: {
        sessionId: string;
        propositionId: string;
        observationId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/propositions/{propositionId}/observations/{observationId}';
};

export type GetObservationDetailsResponses = {
    200: GetObservationDetailsResponseDto;
};

export type GetObservationDetailsResponse = GetObservationDetailsResponses[keyof GetObservationDetailsResponses];

export type UpdateObservationData = {
    body: UpdateObservationDto;
    path: {
        sessionId: string;
        propositionId: string;
        observationId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/propositions/{propositionId}/observations/{observationId}';
};

export type UpdateObservationResponses = {
    204: void;
};

export type UpdateObservationResponse = UpdateObservationResponses[keyof UpdateObservationResponses];

export type GetObservationAttachmentUrlData = {
    body?: never;
    path: {
        sessionId: string;
        propositionId: string;
        observationId: string;
        fileId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/propositions/{propositionId}/observations/{observationId}/attachments/{fileId}/url';
};

export type GetObservationAttachmentUrlResponses = {
    200: GetObservationAttachmentUrlResponseDto;
};

export type GetObservationAttachmentUrlResponse = GetObservationAttachmentUrlResponses[keyof GetObservationAttachmentUrlResponses];

export type RenameObservationAttachmentData = {
    body: RenameAttachmentDto;
    path: {
        sessionId: string;
        propositionId: string;
        observationId: string;
        fileId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/propositions/{propositionId}/observations/{observationId}/attachments/{fileId}';
};

export type RenameObservationAttachmentResponses = {
    204: void;
};

export type RenameObservationAttachmentResponse = RenameObservationAttachmentResponses[keyof RenameObservationAttachmentResponses];

export type AttachMembreCommentScreenshotsData = {
    body: AttachMembreCommentScreenshotsDto;
    path: {
        sessionId: string;
        propositionId: string;
        observationId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/propositions/{propositionId}/observations/{observationId}/membre-comments/screenshots';
};

export type AttachMembreCommentScreenshotsResponses = {
    200: AttachedMembreCommentScreenshotsDto;
};

export type AttachMembreCommentScreenshotsResponse = AttachMembreCommentScreenshotsResponses[keyof AttachMembreCommentScreenshotsResponses];

export type WriteMembreCommentData = {
    body: WriteMembreCommentDto;
    path: {
        sessionId: string;
        propositionId: string;
        observationId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/propositions/{propositionId}/observations/{observationId}/membre-comments';
};

export type WriteMembreCommentResponses = {
    204: void;
};

export type WriteMembreCommentResponse = WriteMembreCommentResponses[keyof WriteMembreCommentResponses];

export type ScheduleObservantAuditionData = {
    body: ScheduleObservantAuditionDto;
    path: {
        sessionId: string;
        propositionId: string;
        observationId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/propositions/{propositionId}/observations/{observationId}/audition/schedule';
};

export type ScheduleObservantAuditionResponses = {
    204: void;
};

export type ScheduleObservantAuditionResponse = ScheduleObservantAuditionResponses[keyof ScheduleObservantAuditionResponses];

export type FollowUpOnObservationData = {
    body: FollowUpOnObservationDto;
    path: {
        sessionId: string;
        propositionId: string;
        observationId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/propositions/{propositionId}/observations/{observationId}/follow-up';
};

export type FollowUpOnObservationResponses = {
    204: void;
};

export type FollowUpOnObservationResponse = FollowUpOnObservationResponses[keyof FollowUpOnObservationResponses];

export type FindPriorFollowUpsData = {
    body?: never;
    path: {
        sessionId: string;
        propositionId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/propositions/{propositionId}/prior-follow-ups';
};

export type FindPriorFollowUpsResponses = {
    200: FoundPriorFollowUpsDto;
};

export type FindPriorFollowUpsResponse = FindPriorFollowUpsResponses[keyof FindPriorFollowUpsResponses];

export type ListSessionObservationsData = {
    body?: never;
    path: {
        sessionId: string;
    };
    query?: {
        followUps?: string;
        search?: string;
        sortBy?: 'dateReception' | 'observedMagistrat';
        /**
         * 'true' sorts from the highest value
         */
        sortDesc?: string | boolean;
        limit?: number;
        page?: number;
    };
    url: '/api/sessions/v2/{sessionId}/observations';
};

export type ListSessionObservationsResponses = {
    200: ListedSessionObservationsDto;
};

export type ListSessionObservationsResponse = ListSessionObservationsResponses[keyof ListSessionObservationsResponses];

export type CreateObservationsData = {
    body: CreateObservationsDto;
    path: {
        sessionId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/observations';
};

export type CreateObservationsResponses = {
    204: void;
};

export type CreateObservationsResponse = CreateObservationsResponses[keyof CreateObservationsResponses];

export type CountSessionObservationsData = {
    body?: never;
    path: {
        sessionId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/observations/count';
};

export type CountSessionObservationsResponses = {
    200: CountedSessionObservationsDto;
};

export type CountSessionObservationsResponse = CountSessionObservationsResponses[keyof CountSessionObservationsResponses];

export type ListObservationsAttachmentsData = {
    body?: never;
    path: {
        sessionId: string;
    };
    query?: {
        excludeObservationId?: string;
        magistratId?: string;
    };
    url: '/api/sessions/v2/{sessionId}/observations/attachments';
};

export type ListObservationsAttachmentsResponses = {
    200: ListedObservationsAttachmentsDto;
};

export type ListObservationsAttachmentsResponse = ListObservationsAttachmentsResponses[keyof ListObservationsAttachmentsResponses];

export type ListObservedPropositionsData = {
    body?: never;
    path: {
        sessionId: string;
    };
    query: {
        magistratId: string;
    };
    url: '/api/sessions/v2/{sessionId}/observations/observed-propositions';
};

export type ListObservedPropositionsResponses = {
    200: ListedObservedPropositionsDto;
};

export type ListObservedPropositionsResponse = ListObservedPropositionsResponses[keyof ListObservedPropositionsResponses];

export type FollowUpOnObservationsData = {
    body: FollowUpOnObservationsDto;
    path: {
        sessionId: string;
    };
    query?: never;
    url: '/api/sessions/v2/{sessionId}/observations/follow-up';
};

export type FollowUpOnObservationsResponses = {
    204: void;
};

export type FollowUpOnObservationsResponse = FollowUpOnObservationsResponses[keyof FollowUpOnObservationsResponses];

export type ListPremiersPresidentsCourDAppelData = {
    body?: never;
    path?: never;
    query?: {
        alerts?: Array<'RETIREMENT' | 'SEVEN_YEARS_ON_POSTE' | 'PROPOSED_IN_SESSION'>;
        deadlines?: Array<'WITHIN_SIX_MONTHS' | 'WITHIN_TWELVE_MONTHS'>;
        search?: string;
        statuses?: Array<'OCCUPIED' | 'MAY_BECOME_VACANT' | 'VACANT'>;
        sortBy?: 'installationDate' | 'juridiction' | 'name' | 'status';
        /**
         * 'true' sorts from the highest value
         */
        sortDesc?: string | boolean;
        limit?: number;
        page?: number;
    };
    url: '/api/veille-des-postes/v1/cours-d-appel';
};

export type ListPremiersPresidentsCourDAppelResponses = {
    200: ListedPremiersPresidentsCourDAppelDto;
};

export type ListPremiersPresidentsCourDAppelResponse = ListPremiersPresidentsCourDAppelResponses[keyof ListPremiersPresidentsCourDAppelResponses];

export type ListMagistratsCourDeCassationData = {
    body?: never;
    path?: never;
    query?: {
        alerts?: Array<'RETIREMENT' | 'SEVEN_YEARS_ON_POSTE' | 'PROPOSED_IN_SESSION'>;
        deadlines?: Array<'WITHIN_SIX_MONTHS' | 'WITHIN_TWELVE_MONTHS'>;
        search?: string;
        statuses?: Array<'OCCUPIED' | 'MAY_BECOME_VACANT' | 'VACANT'>;
        fonctions?: Array<'PREMIER_PRESIDENT' | 'PRESIDENT_DE_CHAMBRE' | 'CONSEILLER' | 'CONSEILLER_REFERENDAIRE' | 'AUDITEUR_SECOND_GRADE' | 'AUDITEUR_PREMIER_GRADE'>;
        sortBy?: 'installationDate' | 'name' | 'status';
        /**
         * 'true' sorts from the highest value
         */
        sortDesc?: string | boolean;
        limit?: number;
        page?: number;
    };
    url: '/api/veille-des-postes/v1/cour-de-cassation';
};

export type ListMagistratsCourDeCassationResponses = {
    200: ListedMagistratsCourDeCassationDto;
};

export type ListMagistratsCourDeCassationResponse = ListMagistratsCourDeCassationResponses[keyof ListMagistratsCourDeCassationResponses];

export type ListPresidentsTribunalJudiciaireData = {
    body?: never;
    path?: never;
    query?: {
        alerts?: Array<'RETIREMENT' | 'SEVEN_YEARS_ON_POSTE' | 'PROPOSED_IN_SESSION'>;
        deadlines?: Array<'WITHIN_SIX_MONTHS' | 'WITHIN_TWELVE_MONTHS'>;
        search?: string;
        statuses?: Array<'OCCUPIED' | 'MAY_BECOME_VACANT' | 'VACANT'>;
        ressorts?: Array<string>;
        sortBy?: 'installationDate' | 'juridiction' | 'name' | 'ressort' | 'status';
        /**
         * 'true' sorts from the highest value
         */
        sortDesc?: string | boolean;
        limit?: number;
        page?: number;
    };
    url: '/api/veille-des-postes/v1/tribunaux-judiciaires';
};

export type ListPresidentsTribunalJudiciaireResponses = {
    200: ListedPresidentsTribunalJudiciaireDto;
};

export type ListPresidentsTribunalJudiciaireResponse = ListPresidentsTribunalJudiciaireResponses[keyof ListPresidentsTribunalJudiciaireResponses];

export type WithdrawVacancePosteData = {
    body?: never;
    path: {
        magistratId: string;
    };
    query?: never;
    url: '/api/veille-des-postes/v1/magistrats/{magistratId}/vacance';
};

export type WithdrawVacancePosteResponses = {
    204: void;
};

export type WithdrawVacancePosteResponse = WithdrawVacancePosteResponses[keyof WithdrawVacancePosteResponses];

export type FindVacancePosteData = {
    body?: never;
    path: {
        magistratId: string;
    };
    query?: never;
    url: '/api/veille-des-postes/v1/magistrats/{magistratId}/vacance';
};

export type FindVacancePosteResponses = {
    200: FoundVacancePosteDto;
};

export type FindVacancePosteResponse = FindVacancePosteResponses[keyof FindVacancePosteResponses];

export type DeclareVacancePosteData = {
    body: DeclareVacancePosteDto;
    path: {
        magistratId: string;
    };
    query?: never;
    url: '/api/veille-des-postes/v1/magistrats/{magistratId}/vacance';
};

export type DeclareVacancePosteResponses = {
    204: void;
};

export type DeclareVacancePosteResponse = DeclareVacancePosteResponses[keyof DeclareVacancePosteResponses];

export type ListVivierOfJuridictionData = {
    body?: never;
    path: {
        juridictionId: string;
    };
    query?: {
        magistratStatuses?: Array<'VERIFIED' | 'UNVERIFIED'>;
        search?: string;
        sortBy?: 'magistrat' | 'submittedOn';
        /**
         * 'true' sorts from the highest value
         */
        sortDesc?: string | boolean;
        limit?: number;
        page?: number;
    };
    url: '/api/veille-des-postes/v1/juridictions/{juridictionId}/candidatures';
};

export type ListVivierOfJuridictionResponses = {
    200: ListedVivierDto;
};

export type ListVivierOfJuridictionResponse = ListVivierOfJuridictionResponses[keyof ListVivierOfJuridictionResponses];

export type ListVivierOfJuridictionAsExcelData = {
    body?: never;
    path: {
        juridictionId: string;
    };
    query?: {
        magistratStatuses?: Array<'VERIFIED' | 'UNVERIFIED'>;
        search?: string;
        sortBy?: 'magistrat' | 'submittedOn';
        /**
         * 'true' sorts from the highest value
         */
        sortDesc?: string | boolean;
    };
    url: '/api/veille-des-postes/v1/juridictions/{juridictionId}/candidatures.xlsx';
};

export type ListVivierOfJuridictionAsExcelResponses = {
    200: unknown;
};

export type ListVivierOfCourDeCassationData = {
    body?: never;
    path: {
        fonction: 'PREMIER_PRESIDENT' | 'PRESIDENT_DE_CHAMBRE' | 'CONSEILLER' | 'CONSEILLER_REFERENDAIRE' | 'AUDITEUR_SECOND_GRADE' | 'AUDITEUR_PREMIER_GRADE';
    };
    query?: {
        magistratStatuses?: Array<'VERIFIED' | 'UNVERIFIED'>;
        search?: string;
        sortBy?: 'magistrat' | 'submittedOn';
        chambre?: 'PREMIERE_CIVILE' | 'DEUXIEME_CIVILE' | 'TROISIEME_CIVILE' | 'COMMERCIALE' | 'SOCIALE' | 'CRIMINELLE';
        posteProfileId?: string;
        /**
         * 'true' sorts from the highest value
         */
        sortDesc?: string | boolean;
        limit?: number;
        page?: number;
    };
    url: '/api/veille-des-postes/v1/cour-de-cassation/{fonction}/candidatures';
};

export type ListVivierOfCourDeCassationResponses = {
    200: ListedVivierDto;
};

export type ListVivierOfCourDeCassationResponse = ListVivierOfCourDeCassationResponses[keyof ListVivierOfCourDeCassationResponses];

export type ListVivierOfCourDeCassationAsExcelData = {
    body?: never;
    path: {
        fonction: 'PREMIER_PRESIDENT' | 'PRESIDENT_DE_CHAMBRE' | 'CONSEILLER' | 'CONSEILLER_REFERENDAIRE' | 'AUDITEUR_SECOND_GRADE' | 'AUDITEUR_PREMIER_GRADE';
    };
    query?: {
        magistratStatuses?: Array<'VERIFIED' | 'UNVERIFIED'>;
        search?: string;
        sortBy?: 'magistrat' | 'submittedOn';
        chambre?: 'PREMIERE_CIVILE' | 'DEUXIEME_CIVILE' | 'TROISIEME_CIVILE' | 'COMMERCIALE' | 'SOCIALE' | 'CRIMINELLE';
        posteProfileId?: string;
        /**
         * 'true' sorts from the highest value
         */
        sortDesc?: string | boolean;
    };
    url: '/api/veille-des-postes/v1/cour-de-cassation/{fonction}/candidatures.xlsx';
};

export type ListVivierOfCourDeCassationAsExcelResponses = {
    200: unknown;
};

export type FindJuridictionCommentData = {
    body?: never;
    path: {
        juridictionId: string;
    };
    query?: never;
    url: '/api/veille-des-postes/v1/juridictions/{juridictionId}/commentaire';
};

export type FindJuridictionCommentResponses = {
    200: FoundPosteCommentDto;
};

export type FindJuridictionCommentResponse = FindJuridictionCommentResponses[keyof FindJuridictionCommentResponses];

export type WriteJuridictionCommentData = {
    body: WritePosteCommentDto;
    path: {
        juridictionId: string;
    };
    query?: never;
    url: '/api/veille-des-postes/v1/juridictions/{juridictionId}/commentaire';
};

export type WriteJuridictionCommentResponses = {
    204: void;
};

export type WriteJuridictionCommentResponse = WriteJuridictionCommentResponses[keyof WriteJuridictionCommentResponses];

export type FindPosteCommentData = {
    body?: never;
    path: {
        magistratId: string;
    };
    query?: never;
    url: '/api/veille-des-postes/v1/magistrats/{magistratId}/commentaire';
};

export type FindPosteCommentResponses = {
    200: FoundPosteCommentDto;
};

export type FindPosteCommentResponse = FindPosteCommentResponses[keyof FindPosteCommentResponses];

export type WritePosteCommentData = {
    body: WritePosteCommentDto;
    path: {
        magistratId: string;
    };
    query?: never;
    url: '/api/veille-des-postes/v1/magistrats/{magistratId}/commentaire';
};

export type WritePosteCommentResponses = {
    204: void;
};

export type WritePosteCommentResponse = WritePosteCommentResponses[keyof WritePosteCommentResponses];

export type RemoveVacancePosteAttachmentData = {
    body?: never;
    path: {
        fileId: string;
        magistratId: string;
    };
    query?: never;
    url: '/api/veille-des-postes/v1/magistrats/{magistratId}/vacance/pieces-jointes/{fileId}';
};

export type RemoveVacancePosteAttachmentResponses = {
    204: void;
};

export type RemoveVacancePosteAttachmentResponse = RemoveVacancePosteAttachmentResponses[keyof RemoveVacancePosteAttachmentResponses];

export type OpenVacancePosteAttachmentData = {
    body?: never;
    path: {
        fileId: string;
        magistratId: string;
    };
    query?: never;
    url: '/api/veille-des-postes/v1/magistrats/{magistratId}/vacance/pieces-jointes/{fileId}';
};

export type OpenVacancePosteAttachmentResponses = {
    200: OpenedVacancePosteAttachmentDto;
};

export type OpenVacancePosteAttachmentResponse = OpenVacancePosteAttachmentResponses[keyof OpenVacancePosteAttachmentResponses];

export type RenameVacancePosteAttachmentData = {
    body: RenameAttachmentDto;
    path: {
        fileId: string;
        magistratId: string;
    };
    query?: never;
    url: '/api/veille-des-postes/v1/magistrats/{magistratId}/vacance/pieces-jointes/{fileId}';
};

export type RenameVacancePosteAttachmentResponses = {
    204: void;
};

export type RenameVacancePosteAttachmentResponse = RenameVacancePosteAttachmentResponses[keyof RenameVacancePosteAttachmentResponses];

export type ListAppelsACandidaturesData = {
    body?: never;
    path?: never;
    query: {
        period: 'ONGOING' | 'PAST';
        sortBy?: 'createdOn' | 'deadline' | 'publishedOn' | 'status' | 'type';
        statuses?: Array<'UNPUBLISHED' | 'PUBLISHED'>;
        types?: Array<'GENERAL' | 'SPECIFIC' | 'CCASS'>;
        years?: Array<string>;
        /**
         * 'true' sorts from the highest value
         */
        sortDesc?: string | boolean;
        limit?: number;
        page?: number;
    };
    url: '/api/appels-a-candidatures/v1';
};

export type ListAppelsACandidaturesResponses = {
    200: ListedAppelsACandidaturesDto;
};

export type ListAppelsACandidaturesResponse = ListAppelsACandidaturesResponses[keyof ListAppelsACandidaturesResponses];

export type CreateAppelACandidaturesData = {
    body: CreateAppelACandidaturesDto;
    path?: never;
    query?: never;
    url: '/api/appels-a-candidatures/v1';
};

export type CreateAppelACandidaturesResponses = {
    201: CreatedAppelACandidaturesDto;
};

export type CreateAppelACandidaturesResponse = CreateAppelACandidaturesResponses[keyof CreateAppelACandidaturesResponses];

export type RestorePosteProfileData = {
    body?: never;
    path: {
        posteProfileId: string;
    };
    query?: never;
    url: '/api/appels-a-candidatures/v1/postes-profiles/{posteProfileId}/withdrawal';
};

export type RestorePosteProfileResponses = {
    204: void;
};

export type RestorePosteProfileResponse = RestorePosteProfileResponses[keyof RestorePosteProfileResponses];

export type WithdrawPosteProfileData = {
    body?: never;
    path: {
        posteProfileId: string;
    };
    query?: never;
    url: '/api/appels-a-candidatures/v1/postes-profiles/{posteProfileId}/withdrawal';
};

export type WithdrawPosteProfileResponses = {
    204: void;
};

export type WithdrawPosteProfileResponse = WithdrawPosteProfileResponses[keyof WithdrawPosteProfileResponses];

export type DeleteAppelACandidaturesData = {
    body?: never;
    path: {
        appelId: string;
    };
    query?: never;
    url: '/api/appels-a-candidatures/v1/{appelId}';
};

export type DeleteAppelACandidaturesResponses = {
    204: void;
};

export type DeleteAppelACandidaturesResponse = DeleteAppelACandidaturesResponses[keyof DeleteAppelACandidaturesResponses];

export type FindAppelACandidaturesData = {
    body?: never;
    path: {
        appelId: string;
    };
    query?: never;
    url: '/api/appels-a-candidatures/v1/{appelId}';
};

export type FindAppelACandidaturesResponses = {
    200: FoundAppelACandidaturesDto;
};

export type FindAppelACandidaturesResponse = FindAppelACandidaturesResponses[keyof FindAppelACandidaturesResponses];

export type UpdateAppelACandidaturesData = {
    body: UpdateAppelACandidaturesDto;
    path: {
        appelId: string;
    };
    query?: never;
    url: '/api/appels-a-candidatures/v1/{appelId}';
};

export type UpdateAppelACandidaturesResponses = {
    204: void;
};

export type UpdateAppelACandidaturesResponse = UpdateAppelACandidaturesResponses[keyof UpdateAppelACandidaturesResponses];

export type FindAppelACandidaturesFormData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/appels-a-candidatures/v1/form';
};

export type FindAppelACandidaturesFormResponses = {
    200: FoundAppelACandidaturesFormDto;
};

export type FindAppelACandidaturesFormResponse = FindAppelACandidaturesFormResponses[keyof FindAppelACandidaturesFormResponses];

export type ListCandidaturesData = {
    body?: never;
    path: {
        appelId: string;
    };
    query: {
        posteId: string;
        status?: 'ACTIVE' | 'INACTIVE' | 'CLOSED';
        limit?: number;
        page?: number;
    };
    url: '/api/appels-a-candidatures/v1/{appelId}/candidatures';
};

export type ListCandidaturesResponses = {
    200: ListedCandidaturesDto;
};

export type ListCandidaturesResponse = ListCandidaturesResponses[keyof ListCandidaturesResponses];

export type ListCandidaturesAsExcelData = {
    body?: never;
    path: {
        appelId: string;
    };
    query?: never;
    url: '/api/appels-a-candidatures/v1/{appelId}/candidatures.xlsx';
};

export type ListCandidaturesAsExcelResponses = {
    200: unknown;
};

export type FindCandidatureData = {
    body?: never;
    path: {
        appelId: string;
        candidatureId: string;
    };
    query?: never;
    url: '/api/appels-a-candidatures/v1/{appelId}/candidatures/{candidatureId}';
};

export type FindCandidatureResponses = {
    200: FoundCandidatureDto;
};

export type FindCandidatureResponse = FindCandidatureResponses[keyof FindCandidatureResponses];

export type WriteCandidatureSgCommentData = {
    body: WriteCandidatureSgCommentDto;
    path: {
        appelId: string;
        candidatureId: string;
    };
    query?: never;
    url: '/api/appels-a-candidatures/v1/{appelId}/candidatures/{candidatureId}/sg-comment';
};

export type WriteCandidatureSgCommentResponses = {
    204: void;
};

export type WriteCandidatureSgCommentResponse = WriteCandidatureSgCommentResponses[keyof WriteCandidatureSgCommentResponses];

export type FindCandidatureAttachmentData = {
    body?: never;
    path: {
        appelId: string;
        candidatureId: string;
    };
    query?: never;
    url: '/api/appels-a-candidatures/v1/{appelId}/candidatures/{candidatureId}/attachment';
};

export type FindCandidatureAttachmentResponses = {
    /**
     * The file under the name the candidature gives it, 404 for a candidature without any
     */
    200: Blob | File;
};

export type FindCandidatureAttachmentResponse = FindCandidatureAttachmentResponses[keyof FindCandidatureAttachmentResponses];

export type ListAppelACandidaturesAttachmentsData = {
    body?: never;
    path: {
        appelId: string;
    };
    query?: never;
    url: '/api/appels-a-candidatures/v1/{appelId}/attachments';
};

export type ListAppelACandidaturesAttachmentsResponses = {
    200: ListedAppelACandidaturesAttachmentsDto;
};

export type ListAppelACandidaturesAttachmentsResponse = ListAppelACandidaturesAttachmentsResponses[keyof ListAppelACandidaturesAttachmentsResponses];

export type AddAppelACandidaturesAttachmentsData = {
    body: AddAppelACandidaturesAttachmentsDto;
    path: {
        appelId: string;
    };
    query?: never;
    url: '/api/appels-a-candidatures/v1/{appelId}/attachments';
};

export type AddAppelACandidaturesAttachmentsResponses = {
    204: void;
};

export type AddAppelACandidaturesAttachmentsResponse = AddAppelACandidaturesAttachmentsResponses[keyof AddAppelACandidaturesAttachmentsResponses];

export type RemoveAppelACandidaturesAttachmentData = {
    body?: never;
    path: {
        appelId: string;
        fileId: string;
    };
    query?: never;
    url: '/api/appels-a-candidatures/v1/{appelId}/attachments/{fileId}';
};

export type RemoveAppelACandidaturesAttachmentResponses = {
    204: void;
};

export type RemoveAppelACandidaturesAttachmentResponse = RemoveAppelACandidaturesAttachmentResponses[keyof RemoveAppelACandidaturesAttachmentResponses];

export type OpenAppelACandidaturesAttachmentData = {
    body?: never;
    path: {
        appelId: string;
        fileId: string;
    };
    query?: never;
    url: '/api/appels-a-candidatures/v1/{appelId}/attachments/{fileId}';
};

export type OpenAppelACandidaturesAttachmentResponses = {
    200: OpenedAppelACandidaturesAttachmentDto;
};

export type OpenAppelACandidaturesAttachmentResponse = OpenAppelACandidaturesAttachmentResponses[keyof OpenAppelACandidaturesAttachmentResponses];

export type RenameAppelACandidaturesAttachmentData = {
    body: RenameAttachmentDto;
    path: {
        appelId: string;
        fileId: string;
    };
    query?: never;
    url: '/api/appels-a-candidatures/v1/{appelId}/attachments/{fileId}';
};

export type RenameAppelACandidaturesAttachmentResponses = {
    204: void;
};

export type RenameAppelACandidaturesAttachmentResponse = RenameAppelACandidaturesAttachmentResponses[keyof RenameAppelACandidaturesAttachmentResponses];

export type RemoveAppelACandidaturesSignedDocumentData = {
    body?: never;
    path: {
        appelId: string;
        fileId: string;
    };
    query?: never;
    url: '/api/appels-a-candidatures/v1/{appelId}/signed-document/{fileId}';
};

export type RemoveAppelACandidaturesSignedDocumentResponses = {
    204: void;
};

export type RemoveAppelACandidaturesSignedDocumentResponse = RemoveAppelACandidaturesSignedDocumentResponses[keyof RemoveAppelACandidaturesSignedDocumentResponses];

export type ListAppelACandidaturesPostesData = {
    body?: never;
    path: {
        appelId: string;
    };
    query?: never;
    url: '/api/appels-a-candidatures/v1/{appelId}/postes';
};

export type ListAppelACandidaturesPostesResponses = {
    200: ListedAppelACandidaturesPostesDto;
};

export type ListAppelACandidaturesPostesResponse = ListAppelACandidaturesPostesResponses[keyof ListAppelACandidaturesPostesResponses];

export type PublishAppelACandidaturesData = {
    body: PublishAppelACandidaturesDto;
    path: {
        appelId: string;
    };
    query?: never;
    url: '/api/appels-a-candidatures/v1/{appelId}/publication';
};

export type PublishAppelACandidaturesResponses = {
    204: void;
};

export type PublishAppelACandidaturesResponse = PublishAppelACandidaturesResponses[keyof PublishAppelACandidaturesResponses];

export type DeleteAppelACandidaturesDocumentData = {
    body?: never;
    path: {
        appelId: string;
    };
    query?: never;
    url: '/api/appels-a-candidatures/v1/{appelId}/document';
};

export type DeleteAppelACandidaturesDocumentResponses = {
    204: void;
};

export type DeleteAppelACandidaturesDocumentResponse = DeleteAppelACandidaturesDocumentResponses[keyof DeleteAppelACandidaturesDocumentResponses];

export type FindAppelACandidaturesDocumentData = {
    body?: never;
    path: {
        appelId: string;
    };
    query?: never;
    url: '/api/appels-a-candidatures/v1/{appelId}/document';
};

export type FindAppelACandidaturesDocumentResponses = {
    200: FoundAppelACandidaturesDocumentDto;
};

export type FindAppelACandidaturesDocumentResponse = FindAppelACandidaturesDocumentResponses[keyof FindAppelACandidaturesDocumentResponses];

export type GenerateAppelACandidaturesDocumentData = {
    body: GenerateAppelACandidaturesDocumentDto;
    path: {
        appelId: string;
    };
    query?: never;
    url: '/api/appels-a-candidatures/v1/{appelId}/document';
};

export type GenerateAppelACandidaturesDocumentResponses = {
    204: void;
};

export type GenerateAppelACandidaturesDocumentResponse = GenerateAppelACandidaturesDocumentResponses[keyof GenerateAppelACandidaturesDocumentResponses];

export type UpdateAppelACandidaturesDocumentData = {
    body: UpdateAppelACandidaturesDocumentDto;
    path: {
        appelId: string;
    };
    query?: never;
    url: '/api/appels-a-candidatures/v1/{appelId}/document';
};

export type UpdateAppelACandidaturesDocumentResponses = {
    204: void;
};

export type UpdateAppelACandidaturesDocumentResponse = UpdateAppelACandidaturesDocumentResponses[keyof UpdateAppelACandidaturesDocumentResponses];

export type FindAppelACandidaturesDocumentHtmlData = {
    body?: never;
    path: {
        appelId: string;
    };
    query?: never;
    url: '/api/appels-a-candidatures/v1/{appelId}/document.html';
};

export type FindAppelACandidaturesDocumentHtmlResponses = {
    default: unknown;
};

export type ChangeAppelACandidaturesDocumentDestinatairesData = {
    body: ChangeAppelACandidaturesDocumentDestinatairesDto;
    path: {
        appelId: string;
    };
    query?: never;
    url: '/api/appels-a-candidatures/v1/{appelId}/document/destinataires';
};

export type ChangeAppelACandidaturesDocumentDestinatairesResponses = {
    204: void;
};

export type ChangeAppelACandidaturesDocumentDestinatairesResponse = ChangeAppelACandidaturesDocumentDestinatairesResponses[keyof ChangeAppelACandidaturesDocumentDestinatairesResponses];

export type ResetAppelACandidaturesDocumentTextData = {
    body?: never;
    path: {
        appelId: string;
    };
    query?: never;
    url: '/api/appels-a-candidatures/v1/{appelId}/document/text';
};

export type ResetAppelACandidaturesDocumentTextResponses = {
    204: void;
};

export type ResetAppelACandidaturesDocumentTextResponse = ResetAppelACandidaturesDocumentTextResponses[keyof ResetAppelACandidaturesDocumentTextResponses];

export type UpdateAppelACandidaturesDocumentTextData = {
    body?: {
        html?: Blob | File;
    };
    path: {
        appelId: string;
    };
    query?: never;
    url: '/api/appels-a-candidatures/v1/{appelId}/document/text';
};

export type UpdateAppelACandidaturesDocumentTextResponses = {
    204: void;
};

export type UpdateAppelACandidaturesDocumentTextResponse = UpdateAppelACandidaturesDocumentTextResponses[keyof UpdateAppelACandidaturesDocumentTextResponses];

export type ValidateAppelACandidaturesDocumentData = {
    body?: never;
    path: {
        appelId: string;
    };
    query?: never;
    url: '/api/appels-a-candidatures/v1/{appelId}/document/validation';
};

export type ValidateAppelACandidaturesDocumentResponses = {
    204: void;
};

export type ValidateAppelACandidaturesDocumentResponse = ValidateAppelACandidaturesDocumentResponses[keyof ValidateAppelACandidaturesDocumentResponses];

export type ListPublishedAppelsACandidaturesData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/public/v1/appels-a-candidatures';
};

export type ListPublishedAppelsACandidaturesErrors = {
    /**
     * Missing, unknown or expired token, or revoked client: ask for a new token
     */
    401: unknown;
    /**
     * The request comes from an IP, or asks for a route, the client is not allowed
     */
    403: unknown;
    /**
     * Too many calls within the minute
     */
    429: unknown;
};

export type ListPublishedAppelsACandidaturesResponses = {
    200: ListedPublishedAppelsACandidaturesDto;
};

export type ListPublishedAppelsACandidaturesResponse = ListPublishedAppelsACandidaturesResponses[keyof ListPublishedAppelsACandidaturesResponses];

export type FindPublishedAppelACandidaturesDocumentData = {
    body?: never;
    path: {
        appelId: string;
        documentId: string;
    };
    query?: never;
    url: '/api/public/v1/appels-a-candidatures/{appelId}/documents/{documentId}';
};

export type FindPublishedAppelACandidaturesDocumentErrors = {
    /**
     * Missing, unknown or expired token, or revoked client: ask for a new token
     */
    401: unknown;
    /**
     * The request comes from an IP, or asks for a route, the client is not allowed
     */
    403: unknown;
    /**
     * The appel is not published, or the list no longer gives this document for it
     */
    404: unknown;
    /**
     * Too many calls within the minute
     */
    429: unknown;
    /**
     * Fondation cannot read the file for now: the document stays in the list, download it again after the `Retry-After` delay
     */
    503: unknown;
    /**
     * An error of Fondation: download the document again later
     */
    '5XX': unknown;
};

export type FindPublishedAppelACandidaturesDocumentResponses = {
    /**
     * The file the `url` of a document of the list leads to, under its `name`: a PDF of 50 MiB at most. These calls count, with those of the list, within the calls a minute the scope `appels-a-candidatures:read` allows
     */
    200: Blob | File;
};

export type FindPublishedAppelACandidaturesDocumentResponse = FindPublishedAppelACandidaturesDocumentResponses[keyof FindPublishedAppelACandidaturesDocumentResponses];

export type SendCandidatureData = {
    body: SendCandidatureDto;
    path: {
        candidatureId: string;
    };
    query?: never;
    url: '/api/public/v1/candidatures/{candidatureId}';
};

export type SendCandidatureErrors = {
    /**
     * Two forms, told apart by `error`:
     * - `{ error: "CANDIDATURE_MISMATCH" }`: the sending changes the appel, the poste or the _Magistrat_ of the candidature
     * - `{ message }`, without `error`: the identifier is not a UUID, or the body does not follow its schema (then with `errors`)
     */
    400: SendCandidatureRefusedDto | InvalidCandidatureDto;
    /**
     * Missing, unknown or expired token, or revoked client: ask for a new token
     */
    401: unknown;
    /**
     * The request comes from an IP, or asks for a route, the client is not allowed
     */
    403: unknown;
    /**
     * The appel or the _Magistrat_ is unknown
     */
    404: SendCandidatureRefusedDto;
    /**
     * The appel no longer takes this candidature, the candidature is withdrawn or closed by the nomination of the _Magistrat_, or the file it cites has not come in
     */
    409: SendCandidatureRefusedDto;
    /**
     * Too many calls within the minute
     */
    429: unknown;
};

export type SendCandidatureError = SendCandidatureErrors[keyof SendCandidatureErrors];

export type SendCandidatureResponses = {
    /**
     * Stored, or ignored when Fondation already has a change of this candidature made at the same millisecond or later (see `changedAt`), or when it withdraws a candidature already withdrawn: nothing to do either way
     */
    204: void;
};

export type SendCandidatureResponse = SendCandidatureResponses[keyof SendCandidatureResponses];

export type SendAttachmentData = {
    /**
     * The content of the file, 104857600 bytes (100 MiB) at most, with or without a `Content-Length`. Fondation reads no `Content-Disposition`: the name of the file comes with the candidature that cites it (`attachment.name`). Nor does it check which _Magistrat_ sends it. Proposed, to be agreed: Fondation answers within 120 seconds, which the site waits before it sends the file again; and it deletes a file no candidature cites 7 days after its reception, after which a candidature citing it is refused (`MISSING_ATTACHMENT`) until the file is sent again
     */
    body: Blob | File;
    path: {
        attachmentId: string;
    };
    query?: never;
    url: '/api/public/v1/attachments/{attachmentId}';
};

export type SendAttachmentErrors = {
    /**
     * The identifier is not a UUID
     */
    400: InvalidCandidatureDto;
    /**
     * Missing, unknown or expired token, or revoked client: ask for a new token
     */
    401: unknown;
    /**
     * The request comes from an IP, or asks for a route, the client is not allowed
     */
    403: unknown;
    /**
     * The file is over 104857600 bytes: nothing is kept of it
     */
    413: SendAttachmentRefusedDto;
    /**
     * The file is of none of the formats the route takes: nothing is kept of it
     */
    415: SendAttachmentRefusedDto;
    /**
     * Too many calls within the minute
     */
    429: unknown;
};

export type SendAttachmentError = SendAttachmentErrors[keyof SendAttachmentErrors];

export type SendAttachmentResponses = {
    /**
     * Stored, or ignored when Fondation already has an attachment with this identifier: it keeps the first content it received, without reading nor comparing the new one. Its `Content-Type` and its `Content-Length` are checked before, even then: a file sent again in another format or over the limit is refused (415 or 413)
     */
    204: void;
};

export type SendAttachmentResponse = SendAttachmentResponses[keyof SendAttachmentResponses];

export type ListMagistratPropositionsData = {
    body?: never;
    path: {
        magistratId: string;
    };
    query?: {
        limit?: number;
        page?: number;
    };
    url: '/api/magistrats/v1/{magistratId}/propositions';
};

export type ListMagistratPropositionsResponses = {
    200: ListedMagistratPropositionsDto;
};

export type ListMagistratPropositionsResponse = ListMagistratPropositionsResponses[keyof ListMagistratPropositionsResponses];

export type ListMagistratObservationsData = {
    body?: never;
    path: {
        magistratId: string;
    };
    query?: {
        limit?: number;
        page?: number;
    };
    url: '/api/magistrats/v1/{magistratId}/observations';
};

export type ListMagistratObservationsResponses = {
    200: ListedMagistratObservationsDto;
};

export type ListMagistratObservationsResponse = ListMagistratObservationsResponses[keyof ListMagistratObservationsResponses];

export type ListUsersData = {
    body?: never;
    path?: never;
    query?: {
        roles?: 'SECRETAIRE_GENERAL' | 'SECRETAIRE_GENERAL_ADJOINT' | 'AGENT_DU_POLE_NOMINATION' | 'PRESIDENT_SIEGE' | 'PRESIDENT_SUPPLEANT_SIEGE' | 'PRESIDENT_PARQUET' | 'PRESIDENT_SUPPLEANT_PARQUET' | 'MEMBRE_PARQUET' | 'MEMBRE_SIEGE' | 'MEMBRE_COMMUN' | Array<'SECRETAIRE_GENERAL' | 'SECRETAIRE_GENERAL_ADJOINT' | 'AGENT_DU_POLE_NOMINATION' | 'PRESIDENT_SIEGE' | 'PRESIDENT_SUPPLEANT_SIEGE' | 'PRESIDENT_PARQUET' | 'PRESIDENT_SUPPLEANT_PARQUET' | 'MEMBRE_PARQUET' | 'MEMBRE_SIEGE' | 'MEMBRE_COMMUN'>;
        search?: string;
        sortBy?: 'lastName';
        statuses?: 'ACTIVE' | 'DEACTIVATED' | Array<'ACTIVE' | 'DEACTIVATED'>;
        /**
         * 'true' sorts from the highest value
         */
        sortDesc?: string | boolean;
        limit?: number;
        page?: number;
    };
    url: '/api/administration/v1/users';
};

export type ListUsersResponses = {
    200: PaginatedAdminUserListItemDto;
};

export type ListUsersResponse = ListUsersResponses[keyof ListUsersResponses];

export type CreateUserData = {
    body: CreateUserDto;
    path?: never;
    query?: never;
    url: '/api/administration/v1/users';
};

export type CreateUserResponses = {
    201: CreatedUserDto;
};

export type CreateUserResponse = CreateUserResponses[keyof CreateUserResponses];

export type DetailsUserData = {
    body?: never;
    path: {
        userId: string;
    };
    query?: never;
    url: '/api/administration/v1/users/{userId}';
};

export type DetailsUserResponses = {
    200: DetailedAdminUserDto;
};

export type DetailsUserResponse = DetailsUserResponses[keyof DetailsUserResponses];

export type ListRolesData = {
    body?: never;
    path?: never;
    query?: {
        gender?: 'FEMALE' | 'MALE';
    };
    url: '/api/administration/v1/roles';
};

export type ListRolesResponses = {
    200: ListedAdminUserRolesDto;
};

export type ListRolesResponse = ListRolesResponses[keyof ListRolesResponses];

export type ListFonctionsAuCsmAttribueesData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/administration/v1/fonctions-au-csm-attribuees';
};

export type ListFonctionsAuCsmAttribueesResponses = {
    200: ListedFonctionsAuCsmAttribueesDto;
};

export type ListFonctionsAuCsmAttribueesResponse = ListFonctionsAuCsmAttribueesResponses[keyof ListFonctionsAuCsmAttribueesResponses];

export type UpdateNameData = {
    body: UpdateUserNameDto;
    path: {
        userId: string;
    };
    query?: never;
    url: '/api/administration/v1/users/{userId}/name';
};

export type UpdateNameResponses = {
    204: void;
};

export type UpdateNameResponse = UpdateNameResponses[keyof UpdateNameResponses];

export type UpdateEmailData = {
    body: UpdateUserEmailDto;
    path: {
        userId: string;
    };
    query?: never;
    url: '/api/administration/v1/users/{userId}/email';
};

export type UpdateEmailResponses = {
    204: void;
};

export type UpdateEmailResponse = UpdateEmailResponses[keyof UpdateEmailResponses];

export type UpdatePasswordData = {
    body: UpdateUserPasswordDto;
    path: {
        userId: string;
    };
    query?: never;
    url: '/api/administration/v1/users/{userId}/password';
};

export type UpdatePasswordResponses = {
    204: void;
};

export type UpdatePasswordResponse = UpdatePasswordResponses[keyof UpdatePasswordResponses];

export type UpdateRoleData = {
    body: UpdateUserRoleDto;
    path: {
        userId: string;
    };
    query?: never;
    url: '/api/administration/v1/users/{userId}/role';
};

export type UpdateRoleResponses = {
    204: void;
};

export type UpdateRoleResponse = UpdateRoleResponses[keyof UpdateRoleResponses];

export type UpdateTitre2Data = {
    body: UpdateUserTitreDto;
    path: {
        userId: string;
    };
    query?: never;
    url: '/api/administration/v1/users/{userId}/titre';
};

export type UpdateTitre2Responses = {
    204: void;
};

export type UpdateTitre2Response = UpdateTitre2Responses[keyof UpdateTitre2Responses];

export type UpdateTitreDeDeportData = {
    body: UpdateUserTitreDeDeportDto;
    path: {
        userId: string;
    };
    query?: never;
    url: '/api/administration/v1/users/{userId}/titre-de-deport';
};

export type UpdateTitreDeDeportResponses = {
    204: void;
};

export type UpdateTitreDeDeportResponse = UpdateTitreDeDeportResponses[keyof UpdateTitreDeDeportResponses];

export type DemoteFromAdminData = {
    body?: never;
    path: {
        userId: string;
    };
    query?: never;
    url: '/api/administration/v1/users/{userId}/promotion';
};

export type DemoteFromAdminResponses = {
    204: void;
};

export type DemoteFromAdminResponse = DemoteFromAdminResponses[keyof DemoteFromAdminResponses];

export type PromoteToAdminData = {
    body?: never;
    path: {
        userId: string;
    };
    query?: never;
    url: '/api/administration/v1/users/{userId}/promotion';
};

export type PromoteToAdminResponses = {
    204: void;
};

export type PromoteToAdminResponse = PromoteToAdminResponses[keyof PromoteToAdminResponses];

export type UnmarkTechnicalAccountData = {
    body?: never;
    path: {
        userId: string;
    };
    query?: never;
    url: '/api/administration/v1/users/{userId}/technical-account';
};

export type UnmarkTechnicalAccountResponses = {
    204: void;
};

export type UnmarkTechnicalAccountResponse = UnmarkTechnicalAccountResponses[keyof UnmarkTechnicalAccountResponses];

export type MarkTechnicalAccountData = {
    body?: never;
    path: {
        userId: string;
    };
    query?: never;
    url: '/api/administration/v1/users/{userId}/technical-account';
};

export type MarkTechnicalAccountResponses = {
    204: void;
};

export type MarkTechnicalAccountResponse = MarkTechnicalAccountResponses[keyof MarkTechnicalAccountResponses];

export type ReactivateData = {
    body?: never;
    path: {
        userId: string;
    };
    query?: never;
    url: '/api/administration/v1/users/{userId}/deactivation';
};

export type ReactivateResponses = {
    204: void;
};

export type ReactivateResponse = ReactivateResponses[keyof ReactivateResponses];

export type DeactivateData = {
    body?: never;
    path: {
        userId: string;
    };
    query?: never;
    url: '/api/administration/v1/users/{userId}/deactivation';
};

export type DeactivateResponses = {
    204: void;
};

export type DeactivateResponse = DeactivateResponses[keyof DeactivateResponses];

export type UpdateTitreDeDeport2Data = {
    body: UpdateUserTitreDeDeportDto;
    path: {
        userId: string;
    };
    query?: never;
    url: '/api/membres/v1/{userId}/titre-de-deport';
};

export type UpdateTitreDeDeport2Responses = {
    204: void;
};

export type UpdateTitreDeDeport2Response = UpdateTitreDeDeport2Responses[keyof UpdateTitreDeDeport2Responses];

export type ListSurveysAsExcelData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/surveys/v1/answers.xlsx';
};

export type ListSurveysAsExcelResponses = {
    200: unknown;
};

export type FindSurveyData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/surveys/v1/mine';
};

export type FindSurveyResponses = {
    200: FoundSurveyDto;
};

export type FindSurveyResponse = FindSurveyResponses[keyof FindSurveyResponses];

export type AnswerSurveyData = {
    body: AnswerSurveyDto;
    path?: never;
    query?: never;
    url: '/api/surveys/v1/answer';
};

export type AnswerSurveyResponses = {
    204: void;
};

export type AnswerSurveyResponse = AnswerSurveyResponses[keyof AnswerSurveyResponses];

export type DetailHelpPageData = {
    body?: never;
    path: {
        page: HelpPageEnum;
    };
    query?: never;
    url: '/api/help/v1/pages/{page}';
};

export type DetailHelpPageResponses = {
    200: DetailedHelpPageDto;
};

export type DetailHelpPageResponse = DetailHelpPageResponses[keyof DetailHelpPageResponses];

export type IncludeFilesInHelpPageContentData = {
    body: IncludeFilesInHelpPageContentDto;
    path: {
        page: HelpPageEnum;
    };
    query?: never;
    url: '/api/help/v1/pages/{page}/screenshots';
};

export type IncludeFilesInHelpPageContentResponses = {
    200: IncludedFilesInHelpPageContentDto;
};

export type IncludeFilesInHelpPageContentResponse = IncludeFilesInHelpPageContentResponses[keyof IncludeFilesInHelpPageContentResponses];

export type WriteHelpPageContentData = {
    body: WriteHelpPageContentDto;
    path: {
        page: HelpPageEnum;
    };
    query?: never;
    url: '/api/help/v1/pages/{page}/content';
};

export type WriteHelpPageContentResponses = {
    200: WrittenHelpPageContentDto;
};

export type WriteHelpPageContentResponse = WriteHelpPageContentResponses[keyof WriteHelpPageContentResponses];

export type DetailReaderHelpPageData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/help/v1/page';
};

export type DetailReaderHelpPageResponses = {
    200: DetailedHelpPageDto;
};

export type DetailReaderHelpPageResponse = DetailReaderHelpPageResponses[keyof DetailReaderHelpPageResponses];

export type ListFeedbacksData = {
    body?: never;
    path?: never;
    query?: {
        search?: string;
        sentAgo?: 'MORE_THAN_7_DAYS' | 'MORE_THAN_14_DAYS' | 'MORE_THAN_21_DAYS' | 'MORE_THAN_1_MONTH' | 'MORE_THAN_2_MONTHS';
        sortBy?: 'sentAt' | 'status';
        statuses?: Array<'NEW' | 'ACKNOWLEDGED' | 'PROCESSED' | 'DISMISSED'>;
        /**
         * 'true' sorts from the highest value
         */
        sortDesc?: string | boolean;
        limit?: number;
        page?: number;
    };
    url: '/api/feedbacks/v1';
};

export type ListFeedbacksResponses = {
    200: ListedFeedbacksDto;
};

export type ListFeedbacksResponse = ListFeedbacksResponses[keyof ListFeedbacksResponses];

export type SendFeedbackData = {
    body: SendFeedbackDto;
    path?: never;
    query?: never;
    url: '/api/feedbacks/v1';
};

export type SendFeedbackResponses = {
    204: void;
};

export type SendFeedbackResponse = SendFeedbackResponses[keyof SendFeedbackResponses];

export type ChangeFeedbackStatusData = {
    body: ChangeFeedbackStatusDto;
    path: {
        feedbackId: string;
    };
    query?: never;
    url: '/api/feedbacks/v1/{feedbackId}/status';
};

export type ChangeFeedbackStatusResponses = {
    204: void;
};

export type ChangeFeedbackStatusResponse = ChangeFeedbackStatusResponses[keyof ChangeFeedbackStatusResponses];

export type ListActionLogsData = {
    body?: never;
    path?: never;
    query?: {
        actions?: Array<'SESSION_VALIDATED' | 'SESSION_UPDATED' | 'SESSION_DELETED' | 'SESSION_COMMENT_UPDATED' | 'RAPPORTEURS_AUTO_AFFECTED' | 'RAPPORTEURS_AFFECTED' | 'AFFECTATIONS_PUBLISHED' | 'AUDITION_ADDED' | 'AUDITION_DATE_DEFINED' | 'AUDITIONS_PUBLISHED' | 'PROPOSITION_COMMENT_DEFINED' | 'OBSERVATION_ADDED' | 'OBSERVATION_UPDATED' | 'OBSERVATION_DELETED' | 'ISSUE_PROPOSITION_DEFINED' | 'DOCUMENT_CREATED' | 'DOCUMENT_METADATA_UPDATED' | 'ORDRE_DU_JOUR_PROPOSITIONS_UPDATED' | 'DOCUMENT_CONTENT_UPDATED' | 'DOCUMENT_VALIDATED' | 'DOCUMENT_DELETED' | 'NOTICE_DE_RESTITUTION_RESTITUEE' | 'SESSION_ARCHIVED' | 'LOGGED_IN' | 'LOGGED_OUT' | 'PASSWORD_CHANGED' | 'EMAIL_CHANGED' | 'ACCOUNT_REACTIVATED' | 'ACCOUNT_DEACTIVATED' | 'ACCOUNT_CREATED' | 'ROLE_CHANGED' | 'ADMIN_RIGHT_GRANTED' | 'ADMIN_RIGHT_REVOKED' | 'IMPERSONATION_STARTED' | 'IMPERSONATION_ENDED' | 'RAPPORT_UPDATED' | 'RAPPORT_STATUS_DEFINED' | 'APPEL_A_CANDIDATURES_CREATED' | 'APPEL_A_CANDIDATURES_UPDATED' | 'APPEL_A_CANDIDATURES_DELETED' | 'APPEL_A_CANDIDATURES_ATTACHMENTS_ADDED' | 'APPEL_A_CANDIDATURES_ATTACHMENT_RENAMED' | 'APPEL_A_CANDIDATURES_ATTACHMENT_REMOVED' | 'APPEL_A_CANDIDATURES_DOCUMENT_CREATED' | 'APPEL_A_CANDIDATURES_DOCUMENT_METADATA_UPDATED' | 'APPEL_A_CANDIDATURES_DOCUMENT_CONTENT_UPDATED' | 'APPEL_A_CANDIDATURES_DOCUMENT_VALIDATED' | 'APPEL_A_CANDIDATURES_DOCUMENT_SIGNED' | 'APPEL_A_CANDIDATURES_DOCUMENT_SIGNATURE_REMOVED' | 'APPEL_A_CANDIDATURES_DOCUMENT_DELETED' | 'APPEL_A_CANDIDATURES_PUBLISHED' | 'CANDIDATURE_SG_COMMENT_DEFINED'>;
        kinds?: Array<'ADDITION' | 'UPDATE' | 'DELETION' | 'VALIDATION' | 'CONNECTION'>;
        period?: 'LAST_7_DAYS' | 'LAST_30_DAYS' | 'LAST_3_MONTHS' | 'LAST_YEAR';
        personIds?: Array<string>;
        sessionIds?: Array<string>;
        limit?: number;
        page?: number;
    };
    url: '/api/action-logs/v1';
};

export type ListActionLogsResponses = {
    200: ListedActionLogsDto;
};

export type ListActionLogsResponse = ListActionLogsResponses[keyof ListActionLogsResponses];

export type ListActionLogFiltersData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/api/action-logs/v1/filters';
};

export type ListActionLogFiltersResponses = {
    200: ListedActionLogFiltersDto;
};

export type ListActionLogFiltersResponse = ListActionLogFiltersResponses[keyof ListActionLogFiltersResponses];
