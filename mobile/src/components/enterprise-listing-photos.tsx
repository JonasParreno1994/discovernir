import type { DocumentPickerAsset } from 'expo-document-picker';
import { useState } from 'react';

import { EnterpriseCheckbox } from '@/components/enterprise-form-fields';
import { type EnterpriseListingRevision } from '@/components/enterprise-listing-form';
import { appendEnterpriseImage, chooseEnterpriseImage, PrivateEnterpriseImage } from '@/components/enterprise-media';
import { EnterpriseCard, EnterpriseCopy, EnterpriseFeedback } from '@/components/enterprise-ui';
import { TouristChoice, TouristInput } from '@/components/tourist-form';
import { Button } from '@/components/ui';
import { useEnterpriseAction } from '@/lib/use-enterprise-workspace';

export type EnterpriseListingPhoto = { id: number; url: string; alt_text: string; credit: string; license: string; source_url?: string };

const licenses = [
    { value: 'owned', label: 'Owned' }, { value: 'permission', label: 'Used with Permission' },
    { value: 'CC0', label: 'CC0' }, { value: 'CC-BY-4.0', label: 'CC BY 4.0' }, { value: 'CC-BY-SA-4.0', label: 'CC BY-SA 4.0' },
];

export function EnterpriseListingPhotos({ token, workspace, path, media, revision, editable, onChange }: {
    token: string;
    workspace: number;
    path: string;
    media: EnterpriseListingPhoto[];
    revision: EnterpriseListingRevision;
    editable: boolean;
    onChange: () => void;
}) {
    const action = useEnterpriseAction(token, workspace);
    const [photo, setPhoto] = useState<DocumentPickerAsset>();
    const [message, setMessage] = useState('');
    const [picking, setPicking] = useState(false);
    const [altText, setAltText] = useState('');
    const [credit, setCredit] = useState('');
    const [license, setLicense] = useState('');
    const [source, setSource] = useState('');
    const [confirmed, setConfirmed] = useState(false);
    const [removing, setRemoving] = useState<number>();
    const revisionToken = { revision_id: revision.id, lock_version: revision.lock_version };

    async function pick() {
        if (picking || action.pending) return;
        setMessage('');
        setPicking(true);
        try {
            const selected = await chooseEnterpriseImage(5 * 1024 * 1024);
            if (selected) setPhoto(selected);
        } catch (reason) {
            setMessage(reason instanceof Error ? reason.message : 'Could not choose a photo.');
        } finally {
            setPicking(false);
        }
    }

    async function upload() {
        if (!photo || !confirmed || action.pending || picking) return;
        const body = new FormData();
        appendEnterpriseImage(body, 'photo', photo);
        body.append('alt_text', altText.trim());
        body.append('credit', credit.trim());
        body.append('license', license);
        body.append('source_url', source.trim());
        body.append('rights_confirmed', '1');
        body.append('revision_id', String(revisionToken.revision_id));
        body.append('lock_version', String(revisionToken.lock_version));
        if (await action.run(`${path}/media`, { method: 'POST', body }, 'Photo added.')) {
            setPhoto(undefined);
            setAltText('');
            setCredit('');
            setLicense('');
            setSource('');
            setConfirmed(false);
            onChange();
        }
    }

    async function remove(id: number) {
        if (await action.run(`${path}/media/${id}`, { method: 'DELETE', body: revisionToken }, 'Photo removed.')) {
            setRemoving(undefined);
            onChange();
        }
    }

    return (
        <>
            <EnterpriseCard title="Listing Photos">
                {media.length === 0 && <EnterpriseCopy>No photos are attached to this revision.</EnterpriseCopy>}
                {media.map((item) => (
                    <EnterpriseCard key={item.id} title={item.alt_text}>
                        <PrivateEnterpriseImage path={item.url} token={token} workspace={workspace} label={item.alt_text} />
                        <EnterpriseCopy>{item.credit} · {item.license}</EnterpriseCopy>
                        {editable && (removing === item.id ? <>
                            <Button label="Confirm Photo Removal" disabled={action.pending} onPress={() => void remove(item.id)} />
                            <Button label="Keep Photo" variant="secondary" disabled={action.pending} onPress={() => setRemoving(undefined)} />
                        </> : <Button label="Remove Photo" variant="secondary" disabled={action.pending} onPress={() => setRemoving(item.id)} />)}
                    </EnterpriseCard>
                ))}
            </EnterpriseCard>
            {editable && (
                <EnterpriseCard title="Add Photo">
                    <EnterpriseCopy>Choose a JPG, PNG, or WebP photo up to 5 MB.</EnterpriseCopy>
                    <Button label={photo ? 'Change Photo' : 'Choose Photo'} variant="secondary" disabled={action.pending || picking} onPress={() => void pick()} />
                    {photo && <EnterpriseCopy>{photo.name}</EnterpriseCopy>}
                    <TouristInput label="Photo Description (Alt Text)" value={altText} editable={!action.pending} onChangeText={setAltText} maxLength={240} />
                    <TouristInput label="Photo Credit" value={credit} editable={!action.pending} onChangeText={setCredit} maxLength={240} />
                    <TouristChoice label="License" options={licenses} value={license} onChange={setLicense} />
                    <TouristInput label="Source URL" value={source} editable={!action.pending} onChangeText={setSource} maxLength={2048}
                        autoCapitalize="none" keyboardType="url" />
                    <EnterpriseCheckbox label="I have the rights to publish this photo." checked={confirmed}
                        disabled={action.pending} onChange={setConfirmed} />
                    <Button label="Upload Photo" disabled={!photo || !altText.trim() || !credit.trim() || !license || !confirmed || picking || action.pending}
                        onPress={() => void upload()} />
                </EnterpriseCard>
            )}
            <EnterpriseFeedback busy={action.pending || picking} success={action.success} error={action.error || message} />
        </>
    );
}
