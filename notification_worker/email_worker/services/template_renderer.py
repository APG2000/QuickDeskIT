import os
from jinja2 import Environment, FileSystemLoader, select_autoescape
from settings import settings


class TemplateRenderer:

    def __init__(self):
        templates_dir = settings.TEMPLATES_DIR
        if not os.path.isdir(templates_dir):
            raise RuntimeError(f"Templates directory not found: {templates_dir}")

        self.env = Environment(
            loader=FileSystemLoader(templates_dir),
            autoescape=select_autoescape(["html", "xml"]),
        )

    def render(self, template_name: str, context: dict) -> str:
        template = self.env.get_template(template_name)
        return template.render(**context)
