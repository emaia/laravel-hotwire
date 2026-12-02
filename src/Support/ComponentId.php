<?php

namespace Emaia\LaravelHotwire\Support;

use Illuminate\Http\Request;
use InvalidArgumentException;

final class ComponentId
{
    private ?string $overrideScope = null;

    /** @var array<string, int> */
    private array $counters = [];

    /** @var array<string, array<string, true>> */
    private array $claimedIds = [];

    public function __construct(private readonly Request $request) {}

    /**
     * Resolve an explicit string or model identity, falling back to the current render sequence.
     *
     * A frame-backed overlay host passes its frame: the frame is unique in the document, so the host keeps its id
     * whatever the page renders before it and a morph updates it instead of replacing it.
     */
    public function resolve(string|object|null $id, string $prefix, ?string $modelPrefix = null, ?string $hostFrame = null): string
    {
        if (is_object($id)) {
            return $this->modelId($id, $modelPrefix ?? $prefix);
        }

        if ($id !== null && $id !== '') {
            return $id;
        }

        return $hostFrame === null ? $this->next($prefix) : "{$prefix}-host-{$this->segment($hostFrame)}";
    }

    /** Allocate the next deterministic id for this prefix in the current render scope. */
    public function next(string $prefix): string
    {
        $scope = $this->renderScope();
        $counter = $scope."\0".$prefix;
        $ordinal = $this->counters[$counter] = ($this->counters[$counter] ?? 0) + 1;

        return "{$prefix}-{$scope}-{$ordinal}";
    }

    /** Reserve a preferred id in a scope, appending a numeric suffix until it is free. */
    public function claim(string $scope, string $id): string
    {
        $candidate = $id;
        $suffix = 2;

        while (isset($this->claimedIds[$scope][$candidate])) {
            $candidate = $id.'-'.$suffix;
            $suffix++;
        }

        $this->claimedIds[$scope][$candidate] = true;

        return $candidate;
    }

    /**
     * Isolate fragment identities without leaking their scope into the surrounding render.
     *
     * @template T
     *
     * @param  callable(): T  $render
     * @return T
     */
    public function withinScope(string $scope, callable $render): mixed
    {
        $previous = $this->overrideScope;
        $this->overrideScope = $scope;

        try {
            return $render();
        } finally {
            $this->overrideScope = $previous;
        }
    }

    private function renderScope(): string
    {
        if ($this->overrideScope !== null) {
            return $this->overrideScope;
        }

        $frame = $this->request->turboFrameId();

        if ($frame === null) {
            return 'page';
        }

        return 'frame-'.$this->segment($frame);
    }

    private function segment(string $value): string
    {
        return rawurlencode(preg_replace('/\s+/u', '-', trim($value)) ?? $value);
    }

    private function modelId(object $model, string $prefix): string
    {
        $key = match (true) {
            method_exists($model, 'getKey') => $model->getKey(),
            property_exists($model, 'id') => $model->id,
            default => null,
        };

        if ($key === null || $key === '' || $key === false) {
            throw new InvalidArgumentException('Component id models must have a stable key.');
        }

        return dom_class($model, $prefix).'_'.rawurlencode((string) $key);
    }
}
