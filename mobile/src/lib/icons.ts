import type Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';

export type IconName = ComponentProps<typeof Ionicons>['name'];

// Matches words in a category name or slug to an icon. The first match wins.
const categoryIcons: [RegExp, IconName][] = [
    [/beach|island|coast|sea|shore|sandbar/, 'umbrella'],
    [/dive|diving|snorkel|marine|reef/, 'fish'],
    [/fall|river|spring|lake|pool|water/, 'water'],
    [/mountain|volcano|peak|hik|trek|trail|climb/, 'trail-sign'],
    [/heritage|histor|museum|church|cathedral|monument|ruin|cultur|shrine/, 'library'],
    [/festival|event|music/, 'sparkles'],
    [/food|dining|restaurant|culinary|delicac/, 'restaurant'],
    [/cafe|coffee/, 'cafe'],
    [/farm|agri|garden|flower/, 'flower'],
    [/park|nature|eco|forest|wildlife/, 'leaf'],
    [/adventure|sport|bike|cycling/, 'bicycle'],
    [/boat|cruise|port/, 'boat'],
    [/shop|market|pasalubong|souvenir/, 'storefront'],
    [/resort|hotel|stay|inn|lodg/, 'bed'],
    [/view|scenic|sunset|sunrise/, 'sunny'],
];

export function categoryIcon(category?: { name: string; slug?: string } | null): IconName {
    if (!category) return 'compass';
    const words = `${category.slug ?? ''} ${category.name}`.toLowerCase();
    return categoryIcons.find(([pattern]) => pattern.test(words))?.[1] ?? 'compass';
}

export function initials(name: string) {
    const words = name.replace(/^City of /i, '').split(/\s+/).filter(Boolean);
    return words.slice(0, 2).map((word) => word[0]?.toUpperCase() ?? '').join('') || '?';
}
