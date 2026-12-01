export type EntryKind =
    | 'activity'
    | 'fiesta'
    | 'festival'
    | 'event'
    | 'product';

export type TourismEntry = {
    id: number;
    kind: EntryKind;
    kindLabel: string;
    title: string;
    description: string | null;
    location: string | null;
    start_date: string | null;
    end_date: string | null;
    start_time: string | null;
    end_time: string | null;
};

export type OfficeTourismEntry = TourismEntry & { is_public: boolean };
