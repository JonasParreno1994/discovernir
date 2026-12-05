import type { DocumentPickerAsset } from 'expo-document-picker';
import { useState } from 'react';
import { Alert, Linking, View } from 'react-native';

import { appendEnterpriseImage, chooseEnterpriseImage, PrivateEnterpriseImage } from '@/components/enterprise-media';
import type { EnterpriseService } from '@/components/enterprise-offers';
import { EnterpriseCard, EnterpriseCopy, EnterpriseFeedback } from '@/components/enterprise-ui';
import { TouristChoice, TouristInput } from '@/components/tourist-form';
import { Button } from '@/components/ui';
import { apiBaseUrl } from '@/lib/api';
import { useEnterpriseAction, useEnterpriseResource } from '@/lib/use-enterprise-workspace';

const fields = [
    { id: 'heading', label: 'Heading', limit: 120 }, { id: 'tagline', label: 'Tagline', limit: 200 },
    { id: 'about', label: 'About the establishment', limit: 3000 }, { id: 'footer', label: 'Footer', limit: 600 },
    { id: 'email', label: 'Public email address', limit: 254 }, { id: 'phone', label: 'Public phone number', limit: 40 },
    { id: 'website', label: 'Public website', limit: 500 },
] as const;
type Field = (typeof fields)[number]['id'];
type PageData = {
    version: number;
    content: Partial<Record<Field, string | null>> & { show_gallery?: boolean; services?: EnterpriseService[] };
    photos: { reference: string; alt_text: string; url: string }[];
    photoLimit: number;
    publicUrl: string;
};
type Props = { token: string; workspace: number };

function PageEditor({ token, workspace, data, onSave }: Props & { data: PageData; onSave: () => void }) {
    const [draft, setDraft] = useState(() => Object.fromEntries(fields.map(({ id }) => [id, data.content[id] ?? ''])) as Record<Field, string>);
    const [visible, setVisible] = useState(data.content.show_gallery !== false);
    const [previewError, setPreviewError] = useState<string>();
    const action = useEnterpriseAction(token, workspace);

    async function save() {
        if (await action.run('/page-settings', {
            method: 'PATCH', body: { ...draft, version: data.version, show_gallery: visible, services: data.content.services ?? [] },
        }, 'Public page saved.')) onSave();
    }

    function preview() {
        if (apiBaseUrl && /^\/(tourism-businesses|enterprise-profiles)\/[a-z0-9%-]+$/i.test(data.publicUrl)) {
            void Linking.openURL(`${apiBaseUrl}${data.publicUrl}`).catch(() => setPreviewError('Could not open the public page.'));
        } else {
            setPreviewError('The public page link is unavailable.');
        }
    }

    return <EnterpriseCard title="Public page">
        <EnterpriseCopy>Update the business information shown to visitors.</EnterpriseCopy>
        {fields.map(({ id, label, limit }) => <TouristInput key={id} label={label} value={draft[id]} maxLength={limit}
            multiline={id === 'about' || id === 'footer'} editable={!action.pending}
            autoCapitalize={id === 'email' || id === 'website' ? 'none' : 'sentences'}
            onChangeText={(value) => setDraft((current) => ({ ...current, [id]: value }))} />)}
        <TouristChoice label="Show photo gallery" value={visible ? 'show' : 'hide'} options={[
            { value: 'show', label: 'Show' }, { value: 'hide', label: 'Hide' },
        ]} onChange={(value) => setVisible(value === 'show')} />
        <EnterpriseFeedback error={action.error ?? previewError} busy={action.pending} />
        <Button label="Save public page" disabled={action.pending} onPress={() => void save()} />
        <Button label="Preview on the website" variant="secondary" onPress={preview} />
    </EnterpriseCard>;
}

function GalleryEditor({ data, token, workspace, onChange }: Props & { data: PageData; onChange: () => void }) {
    const [photo, setPhoto] = useState<DocumentPickerAsset>();
    const [alt, setAlt] = useState('');
    const [picking, setPicking] = useState(false);
    const [imageError, setImageError] = useState<string>();
    const action = useEnterpriseAction(token, workspace);

    async function pick() {
        setImageError(undefined);
        setPicking(true);
        try {
            const selection = await chooseEnterpriseImage(4 * 1024 * 1024);
            if (selection) setPhoto(selection);
        } catch (reason) {
            setImageError(reason instanceof Error ? reason.message : 'Could not choose a photo.');
        } finally {
            setPicking(false);
        }
    }

    async function upload() {
        if (!photo) return;
        const body = new FormData();
        appendEnterpriseImage(body, 'photo', photo);
        body.append('alt_text', alt.trim());
        if (await action.run('/page-settings/photos', { method: 'POST', body }, 'Photo added.')) {
            setPhoto(undefined);
            setAlt('');
            onChange();
        }
    }

    async function update(reference: string, cover: boolean) {
        if (await action.run(`/page-settings/photos/${encodeURIComponent(reference)}${cover ? '/cover' : ''}`,
            { method: cover ? 'PATCH' : 'DELETE' }, cover ? 'Cover photo updated.' : 'Photo removed.')) onChange();
    }

    return <EnterpriseCard title="Photo gallery">
        <EnterpriseCopy>{data.photos.length} of {data.photoLimit} photos. The first photo is the cover when no other cover is selected.</EnterpriseCopy>
        {data.photos.map((image, index) => <View key={image.reference} style={{ gap: 8 }}>
            <PrivateEnterpriseImage path={image.url} token={token} workspace={workspace} label={image.alt_text} />
            <EnterpriseCopy>{index === 0 ? 'Cover · ' : ''}{image.alt_text}</EnterpriseCopy>
            {index !== 0 && <Button variant="secondary" label="Set as cover" disabled={action.pending} onPress={() => void update(image.reference, true)} />}
            <Button variant="secondary" label="Remove photo" disabled={action.pending} onPress={() => Alert.alert('Remove this photo?', image.alt_text, [
                { text: 'Keep photo', style: 'cancel' }, { text: 'Remove', style: 'destructive', onPress: () => void update(image.reference, false) },
            ])} />
        </View>)}
        {data.photos.length < data.photoLimit && <>
            <Button variant="secondary" label={photo ? 'Choose a different photo' : 'Choose a photo'} disabled={picking || action.pending} onPress={() => void pick()} />
            {photo && <EnterpriseCopy>{photo.name}</EnterpriseCopy>}
            <TouristInput label="Photo description" value={alt} onChangeText={setAlt} maxLength={200} editable={!action.pending} />
            <Button label="Upload photo" disabled={!photo || !alt.trim() || picking || action.pending} onPress={() => void upload()} />
        </>}
        <EnterpriseFeedback error={imageError ?? action.error} success={action.success} busy={action.pending} />
    </EnterpriseCard>;
}

export function EnterprisePageSettings({ token, workspace, gallery }: Props & { gallery: boolean }) {
    const result = useEnterpriseResource<PageData>('/page-settings', token, workspace);
    const [saved, setSaved] = useState(false);

    return <>
        <EnterpriseFeedback busy={result.loading} error={result.error} success={saved ? 'Public page saved.' : undefined} />
        {result.error && <Button label="Try again" onPress={result.refresh} />}
        {result.data && (gallery ? <GalleryEditor data={result.data} token={token} workspace={workspace} onChange={result.refresh} /> : (
            <PageEditor data={result.data} token={token} workspace={workspace} onSave={() => { setSaved(true); result.refresh(); }} />
        ))}
    </>;
}
