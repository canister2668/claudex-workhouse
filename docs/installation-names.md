# Installation names

`$CLAUDEX_WORKHOUSE_ROOT/config/installation-names.json` holds names that belong
to one installation. It is optional and read once when the server starts, so
restart the server after changing it.

```json
{
  "tempCleanupPrefixes": ["project-a-"],
  "collaborationFolders": [
    { "alias": "project-a", "projectId": "project-a" }
  ]
}
```

| Key | Value | Without it |
| --- | --- | --- |
| `tempCleanupPrefixes` | Up to 20 name prefixes, 3 to 40 letters, digits, `.`, `_` or `-`, in any case. Temporary entries starting with one count as session leftovers and may be cleaned up under the usual owner, age and open-file checks. | Only entries of Workhouse and its agents are recognized. |
| `collaborationFolders` | Up to 6 pairs of a folder `alias` (lowercase letters, digits, `-`) and a registered `projectId`. Settings suggests the project's `docs` folder, in this order. `workhouse` and `shared` are taken. | Only the Workhouse workspace itself is suggested; all workspaces stay selectable in their usual order. |

An entry that does not fit is ignored on its own. A file that is not valid JSON
is ignored as a whole with a warning in the server log; the server starts either
way. Versions that do not know the file never open it.
