<hw:field name="mode" label="Appearance">
    <hw:select :options="['light' => 'Light', 'dark' => 'Dark', 'system' => 'System']"
        data-controller="color-scheme" data-action="change->color-scheme#set" />
</hw:field>
<hw:color-scheme.toggle aria-label="Cycle theme" />
<a href="/settings">Settings</a>
