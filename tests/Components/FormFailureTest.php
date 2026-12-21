<?php

use Emaia\LaravelHotwire\Components\Form\Failure;
use Emaia\LaravelHotwire\Registry\HotwireRegistry;

function formFailure(string $blade): DOMElement
{
    return (new DOMXPath(dom((string) test()->blade($blade))))->query('//*[@data-slot="alert"]')->item(0);
}

it('renders a hidden destructive alert that the submit-failure controller reveals', function () {
    $notice = formFailure('<hw:form.failure />');
    $xpath = new DOMXPath($notice->ownerDocument);

    expect($notice->getAttribute('data-controller'))->toBe('submit-failure')
        ->and($notice->hasAttribute('hidden'))->toBeTrue()
        ->and($notice->getAttribute('role'))->toBe('alert')
        ->and($notice->getAttribute('data-variant'))->toBe('destructive')
        ->and(trim($xpath->query('.//*[@data-slot="alert-title"]', $notice)->item(0)->textContent))->toBe('Could not send')
        ->and(trim($xpath->query('.//*[@data-slot="alert-description"]', $notice)->item(0)->textContent))->toBe('Check your connection and try again.')
        ->and($xpath->query('.//*[@data-slot="alert-icon"]//*[local-name()="svg"]', $notice)->count())->toBe(1);
});

it('translates the default text', function () {
    app()->setLocale('pt_BR');
    $notice = formFailure('<hw:form.failure />');

    expect($notice->textContent)->toContain('Não foi possível enviar')
        ->and($notice->textContent)->toContain('Verifique sua conexão e tente de novo.');
});

it('takes its own title, message, variant and extra controllers', function () {
    $notice = formFailure('<hw:form.failure title="Not sent" variant="warning" data-controller="analytics" data-action="submit-failure:failed->analytics#track">Call us.</hw:form.failure>');
    $xpath = new DOMXPath($notice->ownerDocument);

    expect($notice->getAttribute('data-controller'))->toBe('submit-failure analytics')
        ->and($notice->getAttribute('data-action'))->toBe('submit-failure:failed->analytics#track')
        ->and($notice->getAttribute('data-variant'))->toBe('warning')
        ->and(trim($xpath->query('.//*[@data-slot="alert-title"]', $notice)->item(0)->textContent))->toBe('Not sent')
        ->and(trim($xpath->query('.//*[@data-slot="alert-description"]', $notice)->item(0)->textContent))->toBe('Call us.');
});

it('leaves the title out when it is empty', function () {
    $notice = formFailure('<hw:form.failure title="" />');

    expect((new DOMXPath($notice->ownerDocument))->query('.//*[@data-slot="alert-title"]', $notice)->count())->toBe(0);
});

it('registers the notice and its controller', function () {
    $registry = HotwireRegistry::make();

    expect($registry->component('form.failure')?->class)->toBe(Failure::class)
        ->and($registry->component('form.failure')?->controllers)->toBe(['submit-failure'])
        ->and($registry->controller('submit-failure')?->source)->toBe('resources/js/controllers/submit_failure_controller.js');
});
