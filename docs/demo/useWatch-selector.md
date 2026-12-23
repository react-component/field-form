## useWatch-selector

The selector is called with an empty object before the form values are available. Handle fields that may be missing on the first render, for example `values => values.profile?.name`. The selector runs again as watched form values become available.

<code src="../examples/useWatch-selector.tsx"></code>
