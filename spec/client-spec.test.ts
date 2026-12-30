import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import Ajv from 'ajv'
import yaml from 'js-yaml'
import { describe, expect, it } from 'vitest'

interface OpenApiSpec {
  paths?: Record<string, Record<string, { operationId?: string }>>
}

interface ClientSpec {
  conformance: {
    profiles: Record<string, { includes?: string[] }>
  }
  interop: {
    api: {
      assets: Record<string, { operation: string }>
    }
    auth: {
      bootstrapOperation: string
      sessionCheckOperation: string
    }
    mutationPolicy: {
      debouncedBackground: string[]
      waitForServerConfirmation: string[]
    }
    reader: {
      readStatusBadge: {
        reads: string[]
      }
    }
  }
  navigation: {
    destinations: Array<{ id: string; view: string }>
    globalControls: Array<{ id: string; operations?: string[] }>
  }
  views: Record<
    string,
    {
      reads?: string[]
      writes?: string[]
      sections?: Array<{ reads?: string[]; writes?: string[] }>
      actions?: Array<{ operations?: string[] }>
    }
  >
  flows: Record<
    string,
    {
      operations: string[]
      transitions?: Array<{ operations?: string[] }>
    }
  >
}

const rootDir = resolve(import.meta.dirname, '..')

function loadYaml<T>(relativePath: string): T {
  const content = readFileSync(resolve(rootDir, relativePath), 'utf8')
  return yaml.load(content) as T
}

function collectOpenApiOperationIds(openapi: OpenApiSpec): Set<string> {
  const ids = new Set<string>()
  for (const pathItem of Object.values(openapi.paths ?? {})) {
    for (const operation of Object.values(pathItem)) {
      if (operation && typeof operation.operationId === 'string') {
        ids.add(operation.operationId)
      }
    }
  }
  return ids
}

function collectClientSpecOperationRefs(spec: ClientSpec): string[] {
  const refs: string[] = [
    spec.interop.auth.bootstrapOperation,
    spec.interop.auth.sessionCheckOperation,
    ...Object.values(spec.interop.api.assets).map((asset) => asset.operation),
    ...spec.interop.mutationPolicy.debouncedBackground,
    ...spec.interop.mutationPolicy.waitForServerConfirmation,
    ...spec.interop.reader.readStatusBadge.reads,
  ]

  for (const control of spec.navigation.globalControls) {
    refs.push(...(control.operations ?? []))
  }

  for (const view of Object.values(spec.views)) {
    refs.push(...(view.reads ?? []), ...(view.writes ?? []))
    for (const section of view.sections ?? []) {
      refs.push(...(section.reads ?? []), ...(section.writes ?? []))
    }
    for (const action of view.actions ?? []) {
      refs.push(...(action.operations ?? []))
    }
  }

  for (const flow of Object.values(spec.flows)) {
    refs.push(...flow.operations)
    for (const transition of flow.transitions ?? []) {
      refs.push(...(transition.operations ?? []))
    }
  }

  return refs
}

describe('client-spec.yaml', () => {
  const clientSpec = loadYaml<ClientSpec>('spec/client-spec.yaml')
  const openapi = loadYaml<OpenApiSpec>('api/openapi.yaml')
  const schema = JSON.parse(
    readFileSync(resolve(rootDir, 'spec/client-spec.schema.json'), 'utf8'),
  ) as Record<string, unknown>

  it('validates against spec/client-spec.schema.json', () => {
    const ajv = new Ajv({ allErrors: true })
    const validate = ajv.compile(schema)
    const valid = validate(clientSpec)
    expect(validate.errors ?? []).toEqual([])
    expect(valid).toBe(true)
  })

  it('only references operationIds defined in api/openapi.yaml', () => {
    const validOperationIds = collectOpenApiOperationIds(openapi)
    const referenced = [...new Set(collectClientSpecOperationRefs(clientSpec))]
    const unknown = referenced.filter((id) => !validOperationIds.has(id))

    expect(referenced.length).toBeGreaterThan(0)
    expect(unknown).toEqual([])
  })

  it('references valid views from navigation destinations', () => {
    const viewIds = new Set(Object.keys(clientSpec.views))
    for (const dest of clientSpec.navigation.destinations) {
      expect(viewIds.has(dest.view)).toBe(true)
    }
  })

  it('references valid profiles from conformance.profiles[].includes', () => {
    const profileIds = new Set(Object.keys(clientSpec.conformance.profiles))
    for (const profile of Object.values(clientSpec.conformance.profiles)) {
      for (const included of profile.includes ?? []) {
        expect(profileIds.has(included)).toBe(true)
      }
    }
  })
})
