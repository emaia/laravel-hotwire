<?php

namespace Emaia\LaravelHotwire\Support;

final readonly class ControllerStatus
{
    /**
     * @param  string|null  $overridePath  Application file, relative to the controllers directory, that replaces the package controller from another path.
     */
    public function __construct(
        public string $identifier,
        public ControllerOrigin $origin,
        public PublishedCopy $copy,
        public ?string $overridePath,
        public string $sourceFile,
        public string $targetFile,
    ) {}

    /** Describe where the controller loads from and the state of its published copy. */
    public function label(): string
    {
        return $this->overridePath !== null
            ? "application override ({$this->overridePath})"
            : $this->copy->label();
    }

    /** Report whether the published copy should be refreshed from the package. */
    public function needsAttention(): bool
    {
        return $this->overridePath === null && $this->copy === PublishedCopy::Outdated;
    }
}
