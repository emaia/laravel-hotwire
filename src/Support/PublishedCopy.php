<?php

namespace Emaia\LaravelHotwire\Support;

/** State of the application's copy of a package controller or helper. */
enum PublishedCopy: string
{
    case Missing = 'missing';
    case UpToDate = 'up-to-date';
    case Outdated = 'outdated';
    case Diverged = 'diverged';

    /** Describe the copy; a missing one is normal, since controllers load from vendor. */
    public function label(): string
    {
        return match ($this) {
            self::Missing => 'auto-loaded from vendor',
            self::UpToDate => 'up to date',
            self::Outdated => 'outdated',
            self::Diverged => 'diverged (user-owned)',
        };
    }
}
