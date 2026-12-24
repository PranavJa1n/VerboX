# Policy rules

Write the boundaries for each tool in YAML. VerboX evaluates the supplied arguments against the rules published for that project.

## Anatomy of a rule

Each file starts with a `rules` list. This example allows a metrics read only for the staging environment.

```yaml
rules:
  - policy: staging_metrics
    tool: read_metrics
    field: environment
    operator: "=="
    value: staging
    action: allow
    message: "Read staging metrics"
```

- `policy` identifies the rule. `message` explains it to the caller or reviewer.
- `tool` is the decorated Python function name. Match spelling and case.
- `field` names a function argument. The SDK binds positional arguments and fills in defaults before checking.
- `operator` compares that field with `value`. Keep the YAML value type consistent with the Python argument.
- `action` is `allow`, `review` or `block`.

## Operators

Use `>`, `>=`, `<`, `<=`, `==` or `!=` for comparisons. Quote the operator in YAML. Use `always` without a field or value for an unconditional match.

```yaml
rules:
  - policy: public_status
    tool: read_public_status
    operator: always
    action: allow
    message: "Read public status"
```

Use unconditional access only when every valid call is safe. Keep authentication, argument validation and resource permissions inside your application.

## Decision order

1. **No rule for this tool** blocks the call. Missing fields and failed comparisons due to incompatible types also block it.
2. **A matching block** stops the call, even if another rule would allow it.
3. **An allow list** requires at least one matching allow rule whenever the tool has any allow rules.
4. **A matching review** requires a person’s approval after the other checks pass.
5. **Otherwise the call runs.** A tool with only block and review rules can run when neither matches.

For a complete example with overlapping limits, see the [cluster policy](/docs/quickstart#define-the-policy).

## Publish safely

The [CLI](/docs/cli) replaces the project’s entire ruleset. Keep all rules in version control and review the combined changes before pushing. Test boundary values in a separate project first. To roll back, publish the previous complete version with the Policy editor key.
