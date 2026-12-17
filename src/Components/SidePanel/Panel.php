<?php

namespace Emaia\LaravelHotwire\Components\SidePanel;

use Emaia\LaravelHotwire\Components\BaseComponent as Component;
use Emaia\LaravelHotwire\Components\SidePanel;
use Emaia\LaravelHotwire\Support\StimulusAttributes;
use Emaia\LaravelHotwire\Support\StimulusIdentifier;
use Illuminate\View\ComponentAttributeBag;
use InvalidArgumentException;

class Panel extends Component
{
    public function render()
    {
        return view('hotwire::component-views.side-panel-panel', [
            'panelContentSlotName' => SidePanel::SLOTS['panel-content']['name'],
        ]);
    }

    public function data(): array
    {
        $data = parent::data();
        $data['compute'] = $this->computeResolved(...);

        return $data;
    }

    /** @return array<string, mixed> */
    private function computeResolved(
        ?string $panelId,
        string $identifier,
        string $sidePanelState,
        ComponentAttributeBag $attributes,
    ): array {
        StimulusIdentifier::guard($identifier, 'side-panel.panel');

        if ($panelId === null) {
            throw new InvalidArgumentException('Side Panel panel must be rendered inside a Side Panel root.');
        }

        return [
            'panelAttributes' => StimulusAttributes::merge([
                'id' => $panelId,
                'data-slot' => SidePanel::SLOTS['panel']['name'],
                'data-state' => $sidePanelState,
                "data-{$identifier}-target" => 'panel',
                'inert' => $sidePanelState === 'collapsed',
            ], $attributes, except: [
                'id',
                'data-slot',
                'data-state',
                'inert',
                "data-{$identifier}-target",
            ]),
        ];
    }
}
