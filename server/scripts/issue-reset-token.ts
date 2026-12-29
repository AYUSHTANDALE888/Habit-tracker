import '../src/config/env';
import fs from 'fs';
import path from 'path';
import { spawnSync } from 'child_process';
import { prisma } from '../src/lib/prisma';
import {
    RESET_TOKEN_DEFAULT_TTL_MINUTES,
    ResetTargetNotFoundError,
    issueAdminResetToken,
    resetTargetUserIdSchema,
} from '../src/lib/passwordReset';

interface CliArgs {
    userId?: string;
    confirmUserId?: string;
    ttlMinutes: number;
    lockHash: boolean;
    outFile?: string;
    clipboard: boolean;
}

function parseArgs(argv: string[]): CliArgs {
    const args: CliArgs = {
        ttlMinutes: RESET_TOKEN_DEFAULT_TTL_MINUTES,
        lockHash: false,
        clipboard: false,
    };

    for (let i = 0; i < argv.length; i += 1) {
        const arg = argv[i];
        if (arg === '--user-id' && argv[i + 1]) {
            args.userId = argv[++i];
        } else if (arg === '--confirm-user-id' && argv[i + 1]) {
            args.confirmUserId = argv[++i];
        } else if (arg === '--ttl-minutes' && argv[i + 1]) {
            args.ttlMinutes = Number(argv[++i]);
        } else if (arg === '--lock-hash') {
            args.lockHash = true;
        } else if (arg === '--out-file' && argv[i + 1]) {
            args.outFile = argv[++i];
        } else if (arg === '--clipboard') {
            args.clipboard = true;
        } else if (arg === '--help' || arg === '-h') {
            printUsageAndExit(0);
        } else {
            throw new Error(`Unsupported argument: ${arg}`);
        }
    }

    return args;
}

function printUsageAndExit(code: number): never {
    console.info(
        [
            'Administrator-only one-time password reset token issuer.',
            'Usage:',
            '  npx ts-node scripts/issue-reset-token.ts --user-id <uuid> --confirm-user-id <uuid> [--ttl-minutes 20] [--lock-hash] [--clipboard | --out-file <path>]',
            '',
            'Security rules:',
            '  - Refuses execution under CI.',
            '  - Requires exact --confirm-user-id match to prevent mistargeting.',
            '  - Never prints reset URLs, tokens, emails, or password hashes to stdout/logs.',
        ].join('\n')
    );
    process.exit(code);
}

function copyUrlToClipboard(url: string): void {
    const cmd =
        process.platform === 'win32'
            ? 'clip'
            : process.platform === 'darwin'
            ? 'pbcopy'
            : 'xclip';
    const cmdArgs = cmd === 'xclip' ? ['-selection', 'clipboard'] : [];
    const res = spawnSync(cmd, cmdArgs, {
        input: url,
        encoding: 'utf8',
        stdio: ['pipe', 'ignore', 'pipe'],
    });
    if (res.error || res.status !== 0) {
        throw new Error(
            'Unable to write reset URL to clipboard safely. Specify --out-file <restricted-path> instead.'
        );
    }
}

function writeUrlToRestrictedFile(targetPath: string, url: string): void {
    const resolved = path.resolve(targetPath);
    fs.writeFileSync(resolved, `${url}\n`, { encoding: 'utf8', mode: 0o600, flag: 'wx' });
    try {
        fs.chmodSync(resolved, 0o600);
    } catch {
        // Windows NTFS ignores POSIX chmod; file created exclusively via 'wx'
    }
}

async function main(): Promise<void> {
    if (process.env.CI === 'true') {
        throw new Error('Refusing administrator token issuance in CI environment.');
    }

    const parsed = parseArgs(process.argv.slice(2));
    if (!parsed.userId || !parsed.confirmUserId) {
        throw new Error('Both --user-id and --confirm-user-id are required.');
    }

    const userId = resetTargetUserIdSchema.parse(parsed.userId);
    const confirmUserId = resetTargetUserIdSchema.parse(parsed.confirmUserId);
    if (userId !== confirmUserId) {
        throw new Error('--user-id and --confirm-user-id do not match.');
    }

    if (!parsed.outFile && !parsed.clipboard) {
        // Default to secure clipboard delivery so reset URLs never enter terminal logs
        parsed.clipboard = true;
    }
    if (parsed.outFile && parsed.clipboard) {
        throw new Error('Specify either --clipboard or --out-file, not both.');
    }

    const baseOrigin = (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
        .split(',')[0]
        .trim()
        .replace(/\/+$/, '');

    const issued = await issueAdminResetToken({
        userId,
        ttlMinutes: parsed.ttlMinutes,
        lockAccountHash: parsed.lockHash,
    });

    const resetUrl = `${baseOrigin}/reset-password?token=${encodeURIComponent(issued.rawToken)}`;

    if (parsed.outFile) {
        writeUrlToRestrictedFile(parsed.outFile, resetUrl);
    } else {
        copyUrlToClipboard(resetUrl);
    }

    console.info(
        `Issued single-use reset token (tokenId=${issued.tokenId}, expiresAt=${issued.expiresAt.toISOString()}, delivery=${
            parsed.outFile ? 'restricted-file' : 'clipboard'
        }). Deliver out-of-band without logging the link.`
    );
}

main()
    .catch((err) => {
        if (err instanceof ResetTargetNotFoundError) {
            console.error('Issuance failed: target user ID does not exist.');
        } else {
            console.error('Issuance failed:', err instanceof Error ? err.message : 'Unknown error');
        }
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
