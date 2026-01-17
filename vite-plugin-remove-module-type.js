export function removeModuleType() {
  return {
    name: 'remove-module-type',
    transformIndexHtml(html) {
      return html.replace(/<script type="module"/g, '<script');
    }
  };
}
