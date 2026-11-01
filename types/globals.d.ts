// Globals that exist only in template.js files. scripts/lib/compose.mjs wraps the template in a
// function that receives them (see the header of that file).

/** The "config" object from the source's source.json merged over template.json defaults. */
declare const CONFIG: Record<string, any>;

/** Functions exported by the source's own index.js, which the template may call. */
declare const HOOKS: Record<string, any>;

interface Error {
  /** Sources set this to tell the app not to retry the request. */
  fatal?: boolean;
}
