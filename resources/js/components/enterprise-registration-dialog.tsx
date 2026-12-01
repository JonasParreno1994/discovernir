import { Link } from '@inertiajs/react';
import { ArrowRight, Building2 } from 'lucide-react';
import { useRef } from 'react';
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
import { account, index, signIn } from '@/routes/enterprise';

export default function EnterpriseRegistrationDialog({
    signedIn,
}: {
    signedIn: boolean;
}) {
    const titleRef = useRef<HTMLHeadingElement>(null);

    return (
        <Dialog>
            <DialogTrigger asChild>
                <Button
                    type="button"
                    variant="highlight"
                    size="lg"
                    className="h-auto min-h-11 whitespace-normal"
                >
                    Enterprise Registration &amp; Status{' '}
                    <ArrowRight aria-hidden="true" />
                </Button>
            </DialogTrigger>
            <DialogContent
                className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl"
                onOpenAutoFocus={(event) => {
                    event.preventDefault();
                    titleRef.current?.focus({ preventScroll: true });
                }}
            >
                <DialogHeader>
                    <DialogTitle
                        ref={titleRef}
                        tabIndex={-1}
                        className="pr-6 text-2xl leading-tight"
                    >
                        Register your tourism enterprise
                    </DialogTitle>
                    <DialogDescription>
                        For business owners and authorized representatives
                        registering a tourism establishment in the Negros Island
                        Region.
                    </DialogDescription>
                </DialogHeader>
                <div className="rounded-xl border border-sun-200 bg-sun-50 p-4 text-sun-950">
                    <p className="flex items-center gap-2 font-semibold">
                        <Building2
                            className="size-5 shrink-0"
                            aria-hidden="true"
                        />{' '}
                        Your city or municipality reviews the application
                    </p>
                    <p className="mt-2 text-sm leading-6">
                        Choose the province, city or municipality, and barangay
                        where your establishment operates so the application
                        goes to the right local government unit (LGU).
                    </p>
                </div>
                <div>
                    <h3 className="font-semibold">Before you apply</h3>
                    <ol className="mt-3 list-decimal space-y-3 pl-5 text-sm leading-6 text-muted-foreground">
                        <li>
                            <strong className="text-foreground">
                                Business and location details.
                            </strong>{' '}
                            Have your legal business name, trade name,
                            establishment type and category, full address, and a
                            business email or phone number ready.
                        </li>
                        <li>
                            <strong className="text-foreground">
                                Representative and account details.
                            </strong>{' '}
                            Enter the authorized representative's name, role,
                            and phone number. If you are creating an account,
                            use an email you check regularly and set a password.
                        </li>
                        <li>
                            <strong className="text-foreground">
                                Business permit and supporting documents.
                            </strong>{' '}
                            Have your business permit number, expiry date, and a
                            copy ready. Add proof of authorization or Department
                            of Tourism accreditation details if applicable.
                            Upload PDF, JPEG, or PNG files up to 5 MB each and 7
                            MB total.
                        </li>
                    </ol>
                </div>
                <div>
                    <h3 className="font-semibold">Submit and track</h3>
                    {signedIn && (
                        <p className="mt-2 text-sm leading-6 text-muted-foreground">
                            In My Enterprise Applications, choose{' '}
                            <strong>Register An Establishment</strong> if the
                            option is available.
                        </p>
                    )}
                    <p className="mt-2 text-sm leading-6 text-muted-foreground">
                        Confirm you are authorized to register the establishment
                        and select <strong>Submit To LGU</strong>. Track the
                        status in My Enterprise Applications. If the LGU
                        requests changes, open the application and select{' '}
                        <strong>Edit And Resubmit</strong>. Once approved, you
                        can open your enterprise workspace.
                    </p>
                </div>
                {!signedIn && (
                    <p className="rounded-lg bg-muted p-3 text-sm">
                        Already applied?{' '}
                        <Link
                            href={signIn()}
                            className="font-semibold underline underline-offset-4"
                        >
                            Sign in to track your application
                        </Link>
                        .
                    </p>
                )}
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
                        <Link href={signedIn ? index() : account()}>
                            {signedIn
                                ? 'My Enterprise Applications'
                                : 'Proceed to Registration'}{' '}
                            <ArrowRight aria-hidden="true" />
                        </Link>
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
