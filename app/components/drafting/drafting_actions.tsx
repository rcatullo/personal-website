'use client';
import { useRouter } from "next/navigation";
import * as editorService from 'services/editor_service';
import { useSession } from 'external/external_next_auth_client';
import { IconButton } from '../ui/ui_icon_button';

type ActionParams = {
    id?: number;
    title?: string;
    content?: string;
    version?: number;
    slug?: string;
    slugManual?: boolean;
    draft: boolean;
}

export const DeleteButton = ({ params }: { params: ActionParams }) => {
    const router = useRouter();
    return (
        <IconButton title="Delete" variant="danger" onClick={async () => {
                if (window.confirm('Are you sure you want to delete this post?')) {
                    if (await editorService.removePost(params.id!)) {
                        router.push('/stacks');
                    }
                }
            }}
        >
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 6h18" />
                <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                <line x1="10" y1="11" x2="10" y2="17" />
                <line x1="14" y1="11" x2="14" y2="17" />
            </svg>
        </IconButton>
    )
}

export const DraftButton = ({params, setId, setVersion, setSlug}: { params: ActionParams, setId?: (id: number) => void, setVersion?: (version: number) => void, setSlug?: (slug: string, slugManual: boolean) => void }) => {
    const router = useRouter();
    return (
        <IconButton title={params.draft ? 'Save Draft' : 'Convert to Draft'} onClick={async () => {
                const outcome = await editorService.saveOrUnpublishDraft({
                    id: params.id,
                    title: params.title!,
                    content: params.content!,
                    version: params.version,
                    slug: params.slug,
                    slug_manual: params.slugManual,
                    draft: params.draft,
                });
                if (outcome.kind === 'unpublished') {
                    router.push(`/stacks/new-post/${outcome.id}`);
                } else if (outcome.kind === 'saved') {
                    setId?.(outcome.id);
                    setVersion?.(outcome.version);
                    setSlug?.(outcome.slug, outcome.slug_manual);
                }
            }}
        >
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
                <polyline points="17 21 17 13 7 13 7 21" />
                <polyline points="7 3v5h8" />
            </svg>
        </IconButton>
    )
}

export const PublishButton = ({ params }: { params: ActionParams }) => {
    const router = useRouter();
    if (!params.draft) return null;
    return (
        <IconButton title="Publish" onClick={async () => {
                const finalSlug = params.slugManual && params.slug
                    ? params.slug
                    : editorService.buildDraftSlug(params.title ?? '');
                if (window.confirm(`Publish this post at /stacks/${finalSlug}?`)) {
                    const ok = await editorService.publishPost({
                        title: params.title!,
                        content: params.content!,
                        id: params.id,
                        version: params.version,
                        slug: params.slug,
                        slug_manual: params.slugManual,
                    });
                    if (ok) {
                        router.push('/stacks');
                    }
                }
            }}
        >
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M18 8h1a4 4 0 0 1 0 8h-1" />
                <path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z" />
                <line x1="6" y1="1" x2="6" y2="4" />
                <line x1="10" y1="1" x2="10" y2="4" />
                <line x1="14" y1="1" x2="14" y2="4" />
            </svg>
        </IconButton>
    )
}

export default function Actions({ params, setId, setVersion, setSlug }: { params: ActionParams, setId?: (id: number | undefined) => void, setVersion?: (version: number) => void, setSlug?: (slug: string, slugManual: boolean) => void }) {
    const { data: session } = useSession();
    if (!session) return null;

    return (
        <div className="flex justify-between w-full mt-6 p-2">
            <div className="flex gap-1">
                <PublishButton params={params} />
                <DraftButton params={params} setId={setId} setVersion={setVersion} setSlug={setSlug} />
            </div>
            <div className="flex gap-1">
                <DeleteButton params={params} />
            </div>
        </div>
    )
}