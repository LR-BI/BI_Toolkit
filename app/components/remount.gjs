// Re-creates its content when @key changes. Canon text areas only read their starting text,
// so "Load sample", "Swap" and similar wrap the text area in this and bump the key.
import { array } from '@ember/helper';

<template>
  {{#each (array @key) key="@identity"}}{{yield}}{{/each}}
</template>
