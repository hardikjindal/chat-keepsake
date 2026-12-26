// Runs only for the pages, not the other files: sends http visitors to https, so nobody can change the page on its way to them.
export default {
  fetch(request, env) {
    const url = new URL(request.url);
    if (url.protocol === 'https:') return env.ASSETS.fetch(request);
    url.protocol = 'https:';
    return Response.redirect(url, 301);
  },
};
