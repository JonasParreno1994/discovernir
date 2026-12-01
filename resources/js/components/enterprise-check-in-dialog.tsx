import { useForm } from '@inertiajs/react';
import jsQR from 'jsqr';
import { ScanLine } from 'lucide-react';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import InputError from '@/components/input-error';
import { SelectField } from '@/components/registry-ui';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { store } from '@/routes/enterprise/guest-visits';

const visitCode =
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function CameraScanner({ onScan }: { onScan: (code: string) => void }) {
    const video = useRef<HTMLVideoElement>(null);
    const [error, setError] = useState('');
    const onResult = useEffectEvent(onScan);

    useEffect(() => {
        const camera = video.current;
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d', { willReadFrequently: true });
        let cancelled = false;
        let stream: MediaStream | undefined;
        let timer: number | undefined;

        async function start() {
            if (!camera || !context) return;
            try {
                stream = await navigator.mediaDevices.getUserMedia({
                    video: {
                        facingMode: { ideal: 'environment' },
                        width: { ideal: 640 },
                    },
                    audio: false,
                });
                if (cancelled) {
                    stream.getTracks().forEach((track) => track.stop());
                    return;
                }
                camera.srcObject = stream;
                await camera.play();
                if (cancelled) return;
                timer = window.setInterval(() => {
                    if (!camera.videoWidth || !camera.videoHeight) return;
                    const scale = Math.min(1, 640 / camera.videoWidth);
                    canvas.width = Math.round(camera.videoWidth * scale);
                    canvas.height = Math.round(camera.videoHeight * scale);
                    context.drawImage(
                        camera,
                        0,
                        0,
                        canvas.width,
                        canvas.height,
                    );
                    const image = context.getImageData(
                        0,
                        0,
                        canvas.width,
                        canvas.height,
                    );
                    const result = jsQR(image.data, image.width, image.height, {
                        inversionAttempts: 'dontInvert',
                    });
                    if (result) {
                        if (!visitCode.test(result.data)) {
                            setError(
                                'Scan a QR code from a Discover NIR tourist account.',
                            );
                            return;
                        }
                        window.clearInterval(timer);
                        stream?.getTracks().forEach((track) => track.stop());
                        onResult(result.data);
                    }
                }, 200);
            } catch {
                if (!cancelled)
                    setError(
                        'Camera unavailable. Allow camera access on HTTPS or enter the guest’s code manually.',
                    );
                stream?.getTracks().forEach((track) => track.stop());
            }
        }

        void start();
        return () => {
            cancelled = true;
            window.clearInterval(timer);
            stream?.getTracks().forEach((track) => track.stop());
        };
    }, []);

    return (
        <div className="space-y-2">
            <video
                ref={video}
                aria-label="Camera for scanning tourist QR codes"
                autoPlay
                muted
                playsInline
                className="aspect-video w-full rounded-lg bg-stone-900 object-contain"
            />
            {error && (
                <p role="alert" className="text-sm text-destructive">
                    {error}
                </p>
            )}
        </div>
    );
}

export default function CheckInDialog({ className }: { className?: string }) {
    const form = useForm({ code: '', party_size: '', visit_type: '' });
    const [open, setOpen] = useState(false);
    const [step, setStep] = useState<'scan' | 'manual' | 'details'>('scan');
    const detailsForm = useRef<HTMLFormElement>(null);
    const manualCode = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (!open) return;
        if (step === 'details')
            detailsForm.current?.querySelector('select')?.focus();
        if (step === 'manual') manualCode.current?.focus();
    }, [open, step]);

    function acceptCode(code: string) {
        const trimmed = code.trim();
        if (!visitCode.test(trimmed)) {
            form.setError('code', 'Enter a valid Discover NIR check-in code.');
            return;
        }
        form.clearErrors();
        form.setData('code', trimmed);
        setStep('details');
    }

    return (
        <Dialog
            open={open}
            onOpenChange={(nextOpen) => {
                if (form.processing) return;
                if (nextOpen) {
                    form.reset();
                    form.clearErrors();
                    setStep('scan');
                }
                setOpen(nextOpen);
            }}
        >
            <DialogTrigger asChild>
                <Button
                    size="lg"
                    className={cn('w-full shadow-sm sm:w-auto', className)}
                >
                    <ScanLine aria-hidden="true" />
                    Scan Tourist QR
                </Button>
            </DialogTrigger>
            <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
                <DialogHeader className="pr-6">
                    <DialogTitle>
                        {step === 'details'
                            ? 'Visit details'
                            : 'Scan Tourist QR'}
                    </DialogTitle>
                    <DialogDescription>
                        {step === 'scan' &&
                            'Point the camera at the guest’s Discover NIR QR code.'}
                        {step === 'manual' &&
                            'Enter the check-in code from the guest’s tourist account.'}
                        {step === 'details' &&
                            'Choose the visit type and record the guest’s arrival.'}
                    </DialogDescription>
                </DialogHeader>
                {open && step === 'scan' && (
                    <>
                        <CameraScanner onScan={acceptCode} />
                        <DialogFooter>
                            <Button
                                variant="outline"
                                onClick={() => setStep('manual')}
                            >
                                Enter Code Manually
                            </Button>
                        </DialogFooter>
                    </>
                )}
                {step === 'manual' && (
                    <form
                        className="grid gap-4"
                        onSubmit={(event) => {
                            event.preventDefault();
                            acceptCode(form.data.code);
                        }}
                    >
                        <div className="grid gap-2">
                            <Label htmlFor="check-in-code">
                                Tourist check-in code
                            </Label>
                            <Input
                                ref={manualCode}
                                id="check-in-code"
                                value={form.data.code}
                                onChange={(event) =>
                                    form.setData('code', event.target.value)
                                }
                                autoComplete="off"
                                maxLength={36}
                                required
                                aria-invalid={!!form.errors.code}
                                aria-describedby={
                                    form.errors.code
                                        ? 'check-in-code-error'
                                        : undefined
                                }
                            />
                            <InputError
                                id="check-in-code-error"
                                message={form.errors.code}
                            />
                        </div>
                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setStep('scan')}
                            >
                                Use Camera
                            </Button>
                            <Button type="submit">Continue</Button>
                        </DialogFooter>
                    </form>
                )}
                {step === 'details' && (
                    <form
                        ref={detailsForm}
                        className="grid gap-4"
                        onSubmit={(event) => {
                            event.preventDefault();
                            form.post(store().url, {
                                preserveScroll: true,
                                onSuccess: () => setOpen(false),
                                onError: (errors) => {
                                    if (errors.code) setStep('manual');
                                },
                            });
                        }}
                    >
                        <SelectField
                            id="visit-type"
                            label="Visit type"
                            error={form.errors.visit_type}
                            required
                            value={form.data.visit_type}
                            disabled={form.processing}
                            onChange={(event) =>
                                form.setData('visit_type', event.target.value)
                            }
                        >
                            <option value="">Choose a visit type</option>
                            <option value="overnight">Overnight</option>
                            <option value="day_tour">Day Tour</option>
                        </SelectField>
                        <div className="grid gap-2">
                            <Label htmlFor="party-size">
                                Total guests (optional)
                            </Label>
                            <Input
                                id="party-size"
                                type="number"
                                min={1}
                                max={1000}
                                step={1}
                                value={form.data.party_size}
                                onChange={(event) =>
                                    form.setData(
                                        'party_size',
                                        event.target.value,
                                    )
                                }
                                disabled={form.processing}
                                aria-describedby="party-size-help"
                                aria-invalid={!!form.errors.party_size}
                            />
                            <p
                                id="party-size-help"
                                className="text-sm text-muted-foreground"
                            >
                                The guest and their registered companions are
                                counted automatically. Enter a total if extra
                                guests arrived.
                            </p>
                            <InputError message={form.errors.party_size} />
                        </div>
                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                disabled={form.processing}
                                onClick={() => setStep('scan')}
                            >
                                Scan Again
                            </Button>
                            <Button type="submit" disabled={form.processing}>
                                {form.processing
                                    ? 'Recording Check-in…'
                                    : 'Record Check-in'}
                            </Button>
                        </DialogFooter>
                    </form>
                )}
            </DialogContent>
        </Dialog>
    );
}
