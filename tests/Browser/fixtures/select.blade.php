<form action="/submit" method="post">
    <hw:field name="price" label="Price">
        <hw:select placeholder="Any" :options="[0 => 'Free', 1 => 'Unavailable', 2 => 'Paid']" :disabled-options="['1']" />
    </hw:field>
    <hw:select name="ids[]" multiple :options="[0 => 'Zero', 1 => 'One', 2 => 'Two']"
        :selected="[0, 1, 2]" :disabled-options="[1]" />
    <hw:select name="retired" :options="[0 => 'Retired', 1 => 'Active']" :selected="0" :disabled-options="['0']" />
    <button>Send</button>
</form>
