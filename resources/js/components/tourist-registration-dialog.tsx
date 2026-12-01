import { Link } from '@inertiajs/react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { register } from '@/routes/tourist';

export default function TouristRegistrationDialog({
    label = 'Tourist Registration',
    className = 'inline-flex min-h-11 items-center justify-center rounded-full border border-input px-4 hover:border-brand-600 hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-offset-2',
}: {
    label?: string;
    className?: string;
}) {
    return (
        <Dialog>
            <DialogTrigger asChild>
                <button type="button" className={className}>
                    {label}
                </button>
            </DialogTrigger>
            <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
                <DialogHeader>
                    <DialogTitle className="pr-6 text-2xl leading-tight">
                        Your NIR trip, personalized
                    </DialogTitle>
                    <DialogDescription>
                        Create a tourist account to plan your visit around what
                        you enjoy and what you want to spend.
                    </DialogDescription>
                </DialogHeader>
                <div className="rounded-xl border border-sun-200 bg-sun-50 p-4 text-sun-950">
                    <p className="flex items-center gap-2 font-semibold">
                        <Sparkles
                            className="size-5 shrink-0"
                            aria-hidden="true"
                        />{' '}
                        Recommendations made for you
                    </p>
                    <p className="mt-2 text-sm leading-6">
                        After registration, save your budget, preferred
                        destinations, activities, and attraction types to
                        receive personalized recommendations. Discover
                        attractions that match your interests and tourism
                        enterprises with published rates within your budget.
                    </p>
                </div>
                <div>
                    <h3 className="font-semibold">How to get started</h3>
                    <ol className="mt-3 list-decimal space-y-3 pl-5 text-sm leading-6 text-muted-foreground">
                        <li>
                            <strong className="text-foreground">
                                Create your account.
                            </strong>{' '}
                            Enter your name, email, password, and visitor
                            details. Add companions if you are traveling
                            together.
                        </li>
                        <li>
                            <strong className="text-foreground">
                                Prepare two different identity documents.
                            </strong>{' '}
                            Upload PDF, JPEG, or PNG files, up to 3 MB each, as
                            requested on the registration form.
                        </li>
                        <li>
                            <strong className="text-foreground">
                                Set your travel preferences.
                            </strong>{' '}
                            In your tourist account, choose your interests and
                            destination, enter a maximum enterprise rate in PHP,
                            and save your preferences to see matching
                            recommendations.
                        </li>
                    </ol>
                    <p className="mt-3 text-xs leading-5 text-muted-foreground">
                        Budget matches compare individual published rates, such
                        as room or entrance fees, rather than the total cost of
                        your trip.
                    </p>
                </div>
                <DialogFooter>
                    <DialogClose asChild>
                        <Button type="button" variant="outline">
                            Maybe Later
                        </Button>
                    </DialogClose>
                    <Button
                        asChild
                        className="h-auto min-h-11 bg-highlight whitespace-normal text-highlight-foreground hover:bg-highlight-hover"
                    >
                        <Link href={register()}>
                            Proceed to Registration{' '}
                            <ArrowRight aria-hidden="true" />
                        </Link>
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
