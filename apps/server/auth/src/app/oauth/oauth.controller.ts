import { Controller } from '@nestjs/common';

import {
  GrpcInvalidArgumentException,
  GrpcUnimplementedException,
} from '@nestjs/microservices';

import {
  AuthServiceController,
  AuthServiceControllerMethods,
  AuthenticationApplication,
  AuthenticationFlow,
  StartAuthenticationRequest,
  StartAuthenticationResponse,
} from '@ubfb-workspace/contracts/grpc/auth';

import { OAuthService } from './oauth.service';

@Controller()
@AuthServiceControllerMethods()
export class OAuthController implements AuthServiceController {
  constructor(private readonly _oauthService: OAuthService) {}

  async startAuthentication(
    request: StartAuthenticationRequest,
  ): Promise<StartAuthenticationResponse> {
    if (request.flow === AuthenticationFlow.AUTHENTICATION_FLOW_REGISTRATION) {
      throw new GrpcUnimplementedException(
        'Registration flow is not implemented yet',
      );
    }

    if (request.flow !== AuthenticationFlow.AUTHENTICATION_FLOW_LOGIN) {
      throw new GrpcInvalidArgumentException('Invalid authentication flow');
    }

    let application: 'admin' | 'storefront';

    switch (request.application) {
      case AuthenticationApplication.AUTHENTICATION_APPLICATION_ADMIN:
        application = 'admin';
        break;
      case AuthenticationApplication.AUTHENTICATION_APPLICATION_STOREFRONT:
        application = 'storefront';
        break;
      default:
        throw new GrpcInvalidArgumentException(
          'Invalid authentication application',
        );
    }

    return this._oauthService.startAuthentication({
      application,
      flow: 'login',
    });
  }
}
