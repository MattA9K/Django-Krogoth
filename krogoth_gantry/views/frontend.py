"""Serves the Angular frontend (built from krogoth_frontend/ into static/krogoth_frontend/).

Every page URL that is not an API, admin, static or media URL returns the same
index.html; the Angular router then shows the right KApp. Before sending it,
the <meta name="krogoth-head"> marker is replaced with templates/krogoth_head.html,
so each site keeps its own title, description and social sharing tags.
"""
import inspect
import os
import re

from django.conf import settings
from django.http import HttpResponse
from django.template.loader import render_to_string
from django.utils.html import escape

from krogoth_gantry.views.kapp_api import site_info

HEAD_MARKER = re.compile(r'<meta\s+name=["\']?krogoth-head["\']?\s*/?>', re.IGNORECASE)

_index_cache = {'mtime': None, 'html': None}

NOT_BUILT = """<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Krogoth: frontend not built</title>
<style>body{font-family:system-ui,sans-serif;max-width:46rem;margin:4rem auto;padding:0 1rem;line-height:1.5}
code,pre{background:#f4f4f5;border-radius:4px;padding:2px 4px}pre{padding:12px;overflow:auto}</style></head>
<body><h1>The Krogoth frontend has not been built yet</h1>
<p>Django is running, but <code>%(path)s</code> does not exist.</p>
<p>Build it with the installer, or by hand (Node.js 24 or newer):</p>
<pre>cd krogoth_frontend
npm ci
npx ng build</pre>
<p>Then reload this page. The API and the Django admin
(<a href="/admin_a9k/">/admin_a9k/</a>) work without it.</p></body></html>"""


def _frontend_index():
    path = os.path.join(settings.KROGOTH_FRONTEND_DIR, 'index.html')
    mtime = os.path.getmtime(path)
    if _index_cache['mtime'] != mtime:
        with open(path, encoding='utf-8') as f:
            _index_cache['html'] = f.read()
        _index_cache['mtime'] = mtime
    return _index_cache['html']


def track_visitor(request):
    """Records the visit, as the Krogoth 1.x index page did."""
    from krogoth_gantry.models.krogoth_manager import DataServerEvents, DataVisitorMeta, DataVisitorTracking

    meta = request.META
    try:
        visit = DataVisitorTracking()
        visit.remote_addr = str(meta.get('REMOTE_ADDR') or 'NO_HOST')[:100]
        visit.remote_port = str(meta.get('REMOTE_PORT') or 'NONE')[:24]
        visit.http_user_agent = str(meta.get('HTTP_USER_AGENT') or 'UNKNOWN')[:355]
        visit.save()

        details = DataVisitorMeta(tracker=visit)
        for field, key in (
                ('query_string', 'QUERY_STRING'),
                ('content_length', 'CONTENT_LENGTH'),
                ('content_type', 'CONTENT_TYPE'),
                ('http_accept', 'HTTP_ACCEPT'),
                ('http_accept_encoding', 'HTTP_ACCEPT_ENCODING'),
                ('http_accept_language', 'HTTP_ACCEPT_LANGUAGE'),
                ('http_host', 'HTTP_HOST'),
                ('http_referer', 'HTTP_REFERER'),
                ('remote_host', 'REMOTE_HOST'),
                ('remote_user', 'REMOTE_USER'),
                ('request_method', 'REQUEST_METHOD'),
                ('server_name', 'SERVER_NAME'),
                ('server_port', 'SERVER_PORT'),
        ):
            if meta.get(key):
                setattr(details, field, str(meta[key])[:455])
        details.save()
    except Exception as error:  # tracking must never break the page
        try:
            DataServerEvents.warn('FAILED TO TRACE ' + str(error), inspect.getframeinfo(inspect.currentframe()))
        except Exception:
            pass


def krogoth_frontend(request, *args, **kwargs):
    try:
        index = _frontend_index()
    except OSError:
        path = os.path.join(settings.KROGOTH_FRONTEND_DIR, 'index.html')
        return HttpResponse(NOT_BUILT % {'path': escape(path)}, status=503)

    if getattr(settings, 'KROGOTH_TRACK_VISITORS', True):
        track_visitor(request)

    head = render_to_string('krogoth_head.html', {'site': site_info()}, request=request)
    html = HEAD_MARKER.sub(lambda _match: head, index, count=1)

    response = HttpResponse(html)
    # The page itself is tiny; its scripts have hashed names and are cached by nginx.
    response['Cache-Control'] = 'no-cache'
    return response
