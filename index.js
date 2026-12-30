/**
 *  Personal Site: My humble personal homepage, made with a tiny bit but not much care.
 *  <https://github.com/MattIPv4/Personal-Site/>
 *  Copyright (C) 2023 Matt Cowley (MattIPv4) (me@mattcowley.co.uk)
 *
 *  This program is free software: you can redistribute it and/or modify
 *   it under the terms of the GNU General Public License as published
 *   by the Free Software Foundation, either version 3 of the License, or
 *   (at your option) any later version.
 *  This program is distributed in the hope that it will be useful,
 *   but WITHOUT ANY WARRANTY; without even the implied warranty of
 *   MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 *   GNU General Public License for more details.
 *  You should have received a copy of the GNU General Public License
 *   along with this program. If not, please see
 *   <https://github.com/MattIPv4/Personal-Site/blob/master/LICENSE.md> or <http://www.gnu.org/licenses/>.
 */

// Node
import { join, dirname, relative } from 'node:path';
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync } from 'node:fs';

// SCSS
import * as sass from 'sass';

// JS
import * as esbuild from 'esbuild';
import esbuildYaml from 'esbuild-plugin-yaml';

// HTML
import yaml from 'yaml';
import markdown from 'markdown-it';
import posthtml from 'posthtml';
import posthtmlExpressions from 'posthtml-expressions';
import posthtmInclude from 'posthtml-include';
import posthtmExtend from 'posthtml-extend';
import htmlMinifier from 'html-minifier';

const getFilesInDir = dir => readdirSync(dir, { withFileTypes: true }).flatMap(file => file.isDirectory()
    ? getFilesInDir(join(dir, file.name))
    : join(dir, file.name));

const buildScss = async () => {
    // Get all the files in the directory recursively
    const files = getFilesInDir(join(import.meta.dirname, 'scss'))
        .filter(file => file.endsWith('.scss') && !file.split('/').slice(-1)[0].startsWith('_'));

    // Compile all the files
    const results = await Promise.all(files.map(file =>
        sass.compileAsync(file, { style: 'compressed', sourceMap: true, sourceMapIncludeSources: true })
            .then(res => ({ file, css: res.css, map: res.sourceMap }))));

    // Export the results
    for (const result of results) {
        // Ensure the dir exists
        const file = result.file.slice(join(import.meta.dirname, 'scss').length + 1);
        const dir = dirname(join(import.meta.dirname, 'build', 'css', file));
        if (!existsSync(dir)) mkdirSync(dir, { recursive: true });

        // Write the CSS
        writeFileSync(
            join(import.meta.dirname, 'build', 'css', file.replace(/\.scss$/, '.css')),
            `${result.css}\n/*# sourceMappingURL=${file.split('/').slice(-1)[0].replace(/\.scss$/, '.css.map')} */`,
            { flag: 'w+' }
        );

        // Write the map
        result.map.sources = result.map.sources.map(source => source.replace(/^file:\/\//, '').slice(join(import.meta.dirname, 'scss').length + 1));
        writeFileSync(
            join(import.meta.dirname, 'build', 'css', file.replace(/\.scss$/, '.css.map')),
            JSON.stringify(result.map),
            { flag: 'w+' }
        );
    }
};

const buildJs = async () => {
    // Get all the files in the directory recursively
    const files = getFilesInDir(join(import.meta.dirname, 'js'))
        .filter(file => file.endsWith('.js') && !file.split('/').slice(-1)[0].startsWith('_'));

    // Bundle the files
    await esbuild.build({
        entryPoints: files,
        bundle: true,
        format: 'iife',
        write: true,
        minify: true,
        sourcemap: true,
        outdir: join(import.meta.dirname, 'build', 'js'),
        outbase: join(import.meta.dirname, 'js'),
        plugins: [ esbuildYaml.yamlPlugin() ]
    });
};

const buildHtml = async () => {
    const md = markdown();
    const mdExtLinks = md => md.replace(/<a(.+?)>/g, '<a$1 target="_blank" rel="noopener">');

    // Load in the main config yaml
    const config = yaml.parse(readFileSync(join(import.meta.dirname, 'data', 'config.yaml'), 'utf8'));
    config.meta.description = config.meta.description.replace(/\s*[\r\n]\s*/g, ' ');
    config.meta.keywords = config.meta.keywords.join(', ');
    config.footer.subtitle = config.footer.subtitle.replace(/{{YEAR}}/g, new Date().getFullYear());
    for (const link of config.contact.links) {
        link.title = mdExtLinks(md.renderInline(link.title).replace(/<(\/?)em>/g, '<$1small>'));
    }
    for (const item of config.main) {
        for (const item2 of item.items) {
            item2.title = mdExtLinks(md.renderInline(item2.title));
        }
    }
    for (const item of config.rail) {
        item.content = mdExtLinks(md.render(item.content));
    }

    // Load in all the projects
    const projects = yaml.parse(readFileSync(join(import.meta.dirname, 'data', 'projects.yaml'), 'utf8'));
    for (const project of projects) {
        project.slug = project.title.toLowerCase()
            .replace(/[^a-z0-9-_]/g, '-')
            .replace(/-{2,}/g, '-')
            .replace(/(^-+|-+$)/g, '');
        project.headline = mdExtLinks(md.renderInline(project.headline));
        project.desc = mdExtLinks(md.render(project.desc));
    }

    // Load in playlists
    const playlists = yaml.parse(readFileSync(join(import.meta.dirname, 'data', 'playlists.yaml'), 'utf8'));

    // Get the source files
    const pages = join(import.meta.dirname, 'templates', 'pages');
    const files = getFilesInDir(pages).filter(file => file.endsWith('.html'));

    for (const file of files) {
        // Get the source html
        const html = readFileSync(file, 'utf8');

        // Render it
        const rootCfg = { encoding: 'utf8', root: join(import.meta.dirname, 'templates') };
        const exprCfg = { locals: { config, projects, playlists } };
        const rendered = await posthtml([
            posthtmInclude({ ...rootCfg }),
            posthtmExtend({ ...rootCfg, expressions: { ...exprCfg } }),
            posthtmlExpressions({ ...exprCfg })
        ].filter(x => !!x)).process(html).then(result => result.html);

        // Minify it
        const minified = htmlMinifier.minify(rendered, {
            collapseBooleanAttributes: true,
            collapseWhitespace: true,
            continueOnParseError: true,
            decodeEntities: true,
            includeAutoGeneratedTags: false,
            minifyCSS: true,
            minifyJS: true,
            removeComments: true,
            removeEmptyAttributes: true,
            removeScriptTypeAttributes: true,
            removeStyleLinkTypeAttributes: true,
            sortAttributes: true,
            sortClassName: true
        });

        // Write the file
        writeFileSync(
            join(import.meta.dirname, 'build', relative(pages, file)),
            minified,
            { flag: 'w+' }
        );
    }
};

buildScss()
    .then(() => buildJs())
    .then(() => buildHtml())
    .catch(err => {
        console.error(err);
        process.exit(1);
    });

