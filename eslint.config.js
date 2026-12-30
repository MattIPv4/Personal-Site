import js from '@eslint/js';
import globals from 'globals';

export default [js.configs.recommended, {
    languageOptions: {
        ecmaVersion: 2021,
        sourceType: 'module',
        globals: {
            ...globals.browser,
            ...globals.node
        }
    },
    'rules': {
        'camelcase': 'error',
        'comma-dangle': [
            'error',
            {
                'arrays': 'never',
                'objects': 'never',
                'imports': 'never',
                'exports': 'never',
                'functions': 'never'
            }
        ],
        'comma-spacing': [
            'error',
            {
                'before': false,
                'after': true
            }
        ],
        'comma-style': [
            'error',
            'last'
        ],
        'curly': [
            'error',
            'multi-line'
        ],
        'eol-last': 'error',
        'indent': [
            'error',
            4
        ],
        'no-extra-parens': 'error',
        'no-mixed-spaces-and-tabs': 'error',
        'no-multi-spaces': 'error',
        'no-multi-str': 'error',
        'object-curly-newline': [
            'error',
            {
                'multiline': true,
                'consistent': true
            }
        ],
        'object-curly-spacing': [
            'error',
            'always'
        ],
        'quotes': [
            'error',
            'single',
            {
                'avoidEscape': true,
                'allowTemplateLiterals': false
            }
        ],
        'semi': [
            'error',
            'always'
        ],
        'yoda': [
            'error',
            'never'
        ]
    }
}];
